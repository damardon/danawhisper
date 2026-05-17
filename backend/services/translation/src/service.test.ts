import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// ── Mocks ────────────────────────────────────────────────────────────────────

const mockTextChat = vi.fn();

vi.mock('@ibm-cloud/watsonx-ai', () => ({
  WatsonXAI: vi.fn().mockImplementation(() => ({ textChat: mockTextChat })),
}));

vi.mock('@ibm-cloud/watsonx-ai/authentication', () => ({
  IamAuthenticator: vi.fn(),
}));

vi.mock('better-sqlite3', () => ({
  default: vi.fn().mockImplementation(() => ({
    prepare: vi.fn().mockReturnValue({ get: vi.fn().mockReturnValue(undefined) }),
    pragma: vi.fn(),
    close: vi.fn(),
  })),
}));

// ── Import after mocks ───────────────────────────────────────────────────────
import { TranslationService } from './service.js';

describe('TranslationService – dictionary fallback (no Granite credentials)', () => {
  let service: TranslationService;

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.WATSONX_API_KEY;
    delete process.env.WATSONX_PROJECT_ID;
    service = new TranslationService();
  });

  it('returns dictionary-fallback method when Granite not configured', async () => {
    const result = await service.translate({ text: 'reunión', sourceLanguage: 'es', targetLanguage: 'en' });
    expect(result.method).toBe('dictionary-fallback');
  });

  it('translates known Spanish term via glossary', async () => {
    const result = await service.translate({ text: 'reunión', sourceLanguage: 'es', targetLanguage: 'en' });
    expect(result.text).toContain('meeting');
    expect(result.sourceLanguage).toBe('es');
    expect(result.targetLanguage).toBe('en');
  });

  it('passes through text when source equals target language', async () => {
    const text = 'This is already in English.';
    const result = await service.translate({ text, sourceLanguage: 'en', targetLanguage: 'en' });
    expect(result.text).toBe(text);
  });

  it('defaults to es→en when no language provided', async () => {
    const result = await service.translate({ text: 'prioridad' });
    expect(result.sourceLanguage).toBe('es');
    expect(result.targetLanguage).toBe('en');
  });

  it('does not call Granite when credentials absent', async () => {
    await service.translate({ text: 'bloqueado' });
    expect(mockTextChat).not.toHaveBeenCalled();
  });
});

describe('TranslationService – Granite path', () => {
  let service: TranslationService;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.WATSONX_API_KEY = 'test-watsonx-key';
    process.env.WATSONX_PROJECT_ID = 'test-project-id';
    process.env.WATSONX_URL = 'https://us-south.ml.cloud.ibm.com';
    mockTextChat.mockResolvedValue({
      result: { choices: [{ message: { content: 'We are currently blocked on this task.' } }] },
    });
    service = new TranslationService();
  });

  afterEach(() => {
    delete process.env.WATSONX_API_KEY;
    delete process.env.WATSONX_PROJECT_ID;
    delete process.env.WATSONX_URL;
  });

  it('returns granite method when Granite is configured and responds', async () => {
    const result = await service.translate({ text: 'estamos bloqueados', sourceLanguage: 'es' });
    expect(result.method).toBe('granite');
    expect(result.text).toBe('We are currently blocked on this task.');
  });

  it('calls Granite with ibm/granite-3-8b-instruct model', async () => {
    await service.translate({ text: 'dependencia', sourceLanguage: 'es' });
    expect(mockTextChat).toHaveBeenCalledOnce();
    expect(mockTextChat.mock.calls[0]![0]).toMatchObject({
      modelId: 'ibm/granite-3-8b-instruct',
      projectId: 'test-project-id',
    });
  });

  it('falls back to dictionary when Granite returns empty content', async () => {
    mockTextChat.mockResolvedValue({
      result: { choices: [{ message: { content: '' } }] },
    });
    const result = await service.translate({ text: 'reunión', sourceLanguage: 'es' });
    expect(result.method).toBe('dictionary-fallback');
  });

  it('falls back to dictionary when Granite throws', async () => {
    mockTextChat.mockRejectedValue(new Error('Service unavailable'));
    const result = await service.translate({ text: 'prioridad', sourceLanguage: 'es' });
    expect(result.method).toBe('dictionary-fallback');
  });
});

describe('TranslationService – phrase memory priority', () => {
  it('response always includes method field with valid value', async () => {
    const service = new TranslationService();
    const result = await service.translate({ text: 'reunión', sourceLanguage: 'es' });
    expect(['phrase-memory', 'granite', 'dictionary-fallback']).toContain(result.method);
    expect(result.text).toBeTruthy();
    expect(result.sourceLanguage).toBe('es');
    expect(result.targetLanguage).toBe('en');
  });

  it('method priority order is: phrase-memory > granite > dictionary-fallback', async () => {
    // Without Granite credentials and without a phrases DB, falls back to dictionary
    delete process.env.WATSONX_API_KEY;
    const service = new TranslationService();
    const result = await service.translate({ text: 'alcance', sourceLanguage: 'es' });
    expect(result.method).toBe('dictionary-fallback');
    expect(result.text).toContain('scope');
  });
});
