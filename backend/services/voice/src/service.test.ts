import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// ── Mocks ────────────────────────────────────────────────────────────────────

const mocks = vi.hoisted(() => ({
  mockSynthesize: vi.fn(),
  mockDbSelect: vi.fn(),
  mockDbInsert: vi.fn().mockReturnValue({ values: vi.fn().mockResolvedValue(undefined) }),
  mockDbUpdate: vi.fn().mockReturnValue({
    set: vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue(undefined) }),
  }),
}));

vi.mock('ibm-watson/text-to-speech/v1.js', () => ({
  default: vi.fn().mockImplementation(() => ({ synthesize: mocks.mockSynthesize })),
}));

vi.mock('ibm-watson/auth/index.js', () => ({
  IamAuthenticator: vi.fn(),
}));

vi.mock('./db/index.js', () => ({
  db: {
    select: mocks.mockDbSelect,
    insert: mocks.mockDbInsert,
    update: mocks.mockDbUpdate,
  },
  schema: {
    voiceProfiles: 'voiceProfiles',
    audioSamples: 'audioSamples',
    synthesisCache: 'synthesisCache',
    synthesisHistory: 'synthesisHistory',
  },
}));

vi.mock('drizzle-orm', () => ({
  eq: vi.fn(),
  and: vi.fn(),
}));

vi.mock('fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('fs/promises')>();
  return {
    ...actual,
    default: {
      ...actual,
      mkdir: vi.fn().mockResolvedValue(undefined),
      writeFile: vi.fn().mockResolvedValue(undefined),
      readFile: vi.fn().mockResolvedValue(Buffer.from('wav')),
      access: vi.fn().mockResolvedValue(undefined),
    },
    mkdir: vi.fn().mockResolvedValue(undefined),
    writeFile: vi.fn().mockResolvedValue(undefined),
    readFile: vi.fn().mockResolvedValue(Buffer.from('wav')),
    access: vi.fn().mockResolvedValue(undefined),
  };
});

// ── Import after mocks ───────────────────────────────────────────────────────
import { VoiceService } from './service.js';

// ── Convenience aliases (safe: evaluated after imports, after vi.hoisted) ─────
const { mockSynthesize, mockDbSelect, mockDbInsert, mockDbUpdate } = mocks;

describe('VoiceService – voiceCloningAvailable', () => {
  let service: VoiceService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new VoiceService();
  });

  afterEach(() => {
    delete process.env.IBM_WATSON_TTS_API_KEY;
    delete process.env.IBM_WATSON_TTS_URL;
  });

  it('returns available=false when profile has no modelId', () => {
    const result = service.voiceCloningAvailable(null);
    expect(result.available).toBe(false);
    expect(result.reason).toContain('IBM Watson TTS custom voice model');
  });

  it('returns available=false when IBM TTS credentials not set', () => {
    delete process.env.IBM_WATSON_TTS_API_KEY;
    delete process.env.IBM_WATSON_TTS_URL;
    const result = service.voiceCloningAvailable('some-model-id');
    expect(result.available).toBe(false);
    expect(result.reason).toContain('IBM_WATSON_TTS_API_KEY');
  });

  it('returns available=true when modelId and credentials present', () => {
    process.env.IBM_WATSON_TTS_API_KEY = 'test-key';
    process.env.IBM_WATSON_TTS_URL = 'https://api.us-south.text-to-speech.watson.cloud.ibm.com';
    const result = service.voiceCloningAvailable('custom-model-123');
    expect(result.available).toBe(true);
    expect(result.reason).toBeUndefined();
  });

  it('returns available=false when only one TTS credential is set', () => {
    process.env.IBM_WATSON_TTS_API_KEY = 'test-key';
    delete process.env.IBM_WATSON_TTS_URL;
    const result = service.voiceCloningAvailable('model-id');
    expect(result.available).toBe(false);
  });
});

describe('VoiceService – synthesize cache hit', () => {
  let service: VoiceService;

  const cachedEntry = {
    id: 'cache-1',
    voiceProfileId: 'profile-1',
    textHash: 'abc123',
    audioUrl: '/audio/cached.wav',
    duration: 2.5,
    hitCount: 3,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    service = new VoiceService();
    // Simulate cache hit
    mockDbSelect.mockImplementation(() => ({
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([cachedEntry]),
    }));
  });

  it('returns fromCache=true and cached audioUrl on cache hit', async () => {
    const result = await service.synthesize({
      voiceProfileId: 'profile-1',
      text: 'Hello world',
      useCache: true,
    });
    expect(result.fromCache).toBe(true);
    expect(result.audioUrl).toBe('/audio/cached.wav');
    expect(mockSynthesize).not.toHaveBeenCalled();
  });
});

describe('VoiceService – addAudioSample', () => {
  let service: VoiceService;

  const profile = {
    id: 'profile-1',
    userId: 'user-1',
    audioSamplesCount: 2,
    totalDuration: 250,
    trainingProgress: 40,
    trainingStatus: 'training',
    modelId: null,
    updatedAt: new Date(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    service = new VoiceService();
    mockDbSelect.mockImplementation(() => ({
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([profile]),
    }));
  });

  it('inserts audio sample record', async () => {
    await service.addAudioSample({
      voiceProfileId: 'profile-1',
      fileName: 'sample-3.wav',
      filePath: '/tmp/sample-3.wav',
      duration: 60,
      fileSize: 960000,
    });
    expect(mockDbInsert).toHaveBeenCalled();
  });

  it('updates profile after adding sample', async () => {
    await service.addAudioSample({
      voiceProfileId: 'profile-1',
      fileName: 'sample-3.wav',
      filePath: '/tmp/sample-3.wav',
      duration: 60,
      fileSize: 960000,
    });
    expect(mockDbUpdate).toHaveBeenCalled();
  });
});
