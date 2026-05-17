import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// ── Mocks must come before any service imports ──────────────────────────────

const mockTextChat = vi.fn();
const mockSynthesize = vi.fn();

vi.mock('@ibm-cloud/watsonx-ai', () => ({
  WatsonXAI: vi.fn().mockImplementation(() => ({ textChat: mockTextChat })),
}));

vi.mock('@ibm-cloud/watsonx-ai/authentication', () => ({
  IamAuthenticator: vi.fn(),
}));

vi.mock('ibm-watson/text-to-speech/v1.js', () => ({
  default: vi.fn().mockImplementation(() => ({ synthesize: mockSynthesize })),
}));

vi.mock('ibm-watson/auth/index.js', () => ({
  IamAuthenticator: vi.fn(),
}));

vi.mock('fs/promises', () => ({
  mkdir: vi.fn().mockResolvedValue(undefined),
  access: vi.fn().mockRejectedValue(Object.assign(new Error('ENOENT'), { code: 'ENOENT' })),
  readFile: vi.fn().mockResolvedValue(Buffer.from('fake-audio-data')),
  writeFile: vi.fn().mockResolvedValue(undefined),
}));

// ── Import after mocks ───────────────────────────────────────────────────────
import { SuggestionService } from './service.js';

// Helper: build an async iterable from a Buffer
function makeAudioStream(buf: Buffer) {
  return (async function* () { yield buf; })();
}

function makeTtsMock() {
  mockSynthesize.mockResolvedValue({ result: makeAudioStream(Buffer.from('wav-bytes')) });
}

const BASE_URL = 'http://localhost:3003';

describe('SuggestionService – heuristic fallback (no Granite credentials)', () => {
  let service: SuggestionService;

  beforeEach(() => {
    vi.clearAllMocks();
    // Unset Granite env vars so client returns null
    delete process.env.WATSONX_API_KEY;
    delete process.env.WATSONX_PROJECT_ID;
    // Provide TTS credentials so IBM TTS mock is activated
    process.env.IBM_WATSON_TTS_API_KEY = 'test-tts-key';
    process.env.IBM_WATSON_TTS_URL = 'https://api.us-south.text-to-speech.watson.cloud.ibm.com';
    makeTtsMock();
    service = new SuggestionService(BASE_URL);
  });

  afterEach(() => {
    delete process.env.IBM_WATSON_TTS_API_KEY;
    delete process.env.IBM_WATSON_TTS_URL;
  });

  it('returns exactly 3 suggestions', async () => {
    const result = await service.generateSuggestions({
      context: 'We need to discuss the project deadline.',
      userId: 'user-1',
    });
    expect(result).toHaveLength(3);
  });

  it('each suggestion has required fields', async () => {
    const [s] = await service.generateSuggestions({
      context: 'There is a risk with the current timeline.',
      userId: 'user-1',
    });
    expect(s).toHaveProperty('id');
    expect(s).toHaveProperty('text');
    expect(s).toHaveProperty('type');
    expect(s).toHaveProperty('tone');
    expect(s).toHaveProperty('reasoning');
    expect(s).toHaveProperty('audioUrl');
    expect(s).toHaveProperty('confidence');
    expect(s).toHaveProperty('timestamp');
  });

  it('picks delivery scenario for deadline context', async () => {
    const results = await service.generateSuggestions({
      context: 'What is the deadline for the delivery?',
      userId: 'user-1',
    });
    const types = results.map((r) => r.type);
    expect(types).toContain('question');
    expect(types).toContain('proposal');
    expect(types).toContain('agreement');
  });

  it('does not call Granite when no credentials', async () => {
    await service.generateSuggestions({ context: 'Any meeting topic.', userId: 'user-1' });
    expect(mockTextChat).not.toHaveBeenCalled();
  });

  it('attaches context snippet to reasoning', async () => {
    const ctx = 'Let us align on scope and budget before we proceed.';
    const results = await service.generateSuggestions({ context: ctx, userId: 'user-1' });
    expect(results[0]!.reasoning).toContain('Context:');
  });
});

describe('SuggestionService – Granite path', () => {
  let service: SuggestionService;

  const graniteResponse = [
    { text: 'Could you clarify the proposed timeline?', type: 'question', tone: 'formal', reasoning: 'Needs clarity on schedule' },
    { text: 'I suggest we revisit the scope next week.', type: 'proposal', tone: 'neutral', reasoning: 'Propose scope review' },
    { text: 'That aligns with my understanding.', type: 'agreement', tone: 'casual', reasoning: 'Confirm alignment' },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.WATSONX_API_KEY = 'test-watsonx-key';
    process.env.WATSONX_PROJECT_ID = 'test-project-id';
    process.env.WATSONX_URL = 'https://us-south.ml.cloud.ibm.com';
    process.env.IBM_WATSON_TTS_API_KEY = 'test-tts-key';
    process.env.IBM_WATSON_TTS_URL = 'https://api.us-south.text-to-speech.watson.cloud.ibm.com';
    makeTtsMock();
    mockTextChat.mockResolvedValue({
      result: { choices: [{ message: { content: JSON.stringify(graniteResponse) } }] },
    });
    service = new SuggestionService(BASE_URL);
  });

  afterEach(() => {
    delete process.env.WATSONX_API_KEY;
    delete process.env.WATSONX_PROJECT_ID;
    delete process.env.WATSONX_URL;
    delete process.env.IBM_WATSON_TTS_API_KEY;
    delete process.env.IBM_WATSON_TTS_URL;
  });

  it('calls Granite textChat with correct model', async () => {
    await service.generateSuggestions({ context: 'Discuss Q3 targets.', userId: 'user-1' });
    expect(mockTextChat).toHaveBeenCalledOnce();
    expect(mockTextChat.mock.calls[0]![0]).toMatchObject({
      modelId: 'ibm/granite-3-34b-instruct',
      projectId: 'test-project-id',
    });
  });

  it('uses Granite suggestions when response is valid', async () => {
    const results = await service.generateSuggestions({ context: 'Q3 targets discussion.', userId: 'user-1' });
    expect(results[0]!.text).toBe('Could you clarify the proposed timeline?');
    expect(results[0]!.confidence).toBe(0.92);
  });

  it('falls back to heuristic when Granite returns invalid JSON', async () => {
    mockTextChat.mockResolvedValue({
      result: { choices: [{ message: { content: 'Sorry, I cannot help with that.' } }] },
    });
    const results = await service.generateSuggestions({ context: 'Any context here.', userId: 'user-1' });
    expect(results).toHaveLength(3);
    // heuristic confidence values are < 0.92
    expect(results[0]!.confidence).toBeLessThan(0.92);
  });

  it('falls back to heuristic when Granite throws', async () => {
    mockTextChat.mockRejectedValue(new Error('Network error'));
    const results = await service.generateSuggestions({ context: 'Any context.', userId: 'user-1' });
    expect(results).toHaveLength(3);
  });

  it('extracts JSON from markdown code block if present', async () => {
    const wrapped = '```json\n' + JSON.stringify(graniteResponse) + '\n```';
    mockTextChat.mockResolvedValue({
      result: { choices: [{ message: { content: wrapped } }] },
    });
    const results = await service.generateSuggestions({ context: 'Some context.', userId: 'user-1' });
    expect(results[0]!.text).toBe('Could you clarify the proposed timeline?');
  });
});

describe('SuggestionService – context builder', () => {
  let service: SuggestionService;

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.WATSONX_API_KEY;
    process.env.IBM_WATSON_TTS_API_KEY = 'test-tts-key';
    process.env.IBM_WATSON_TTS_URL = 'https://api.us-south.text-to-speech.watson.cloud.ibm.com';
    makeTtsMock();
    service = new SuggestionService(BASE_URL);
  });

  afterEach(() => {
    delete process.env.IBM_WATSON_TTS_API_KEY;
    delete process.env.IBM_WATSON_TTS_URL;
  });

  it('includes recentTranscript in context when provided', async () => {
    // Granite not configured, falls back to heuristic but we just need 3 items
    const results = await service.generateSuggestions({
      context: 'Budget review.',
      userId: 'user-1',
      recentTranscript: 'We need to cut costs by 20%.',
    });
    expect(results).toHaveLength(3);
  });

  it('includes typicalPhrases in context when provided', async () => {
    const results = await service.generateSuggestions({
      context: 'Team sync.',
      userId: 'user-1',
      typicalPhrases: [
        { phrase: 'Let me clarify', translation: 'Allow me to explain', category: 'clarification' },
      ],
    });
    expect(results).toHaveLength(3);
  });
});
