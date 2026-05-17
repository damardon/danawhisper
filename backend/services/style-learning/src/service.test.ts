import { describe, it, expect, vi, beforeEach } from 'vitest';

// ── Mocks ────────────────────────────────────────────────────────────────────

const mocks = vi.hoisted(() => ({
  mockInsert: vi.fn().mockReturnValue({ values: vi.fn().mockResolvedValue(undefined) }),
  mockUpdate: vi.fn().mockReturnValue({
    set: vi.fn().mockReturnValue({
      where: vi.fn().mockResolvedValue(undefined),
    }),
  }),
  mockSelect: vi.fn(),
}));

vi.mock('./db/index.js', () => ({
  db: {
    select: mocks.mockSelect,
    insert: mocks.mockInsert,
    update: mocks.mockUpdate,
  },
  schema: {
    styleProfiles: 'styleProfiles',
    styleObservations: 'styleObservations',
    styleMetrics: 'styleMetrics',
  },
}));

vi.mock('drizzle-orm', () => ({
  eq: vi.fn((_field: unknown, _val: unknown) => ({ eq: true })),
}));

// ── Import after mocks ───────────────────────────────────────────────────────
import { StyleLearningService } from './service.js';

// ── Convenience aliases (safe: evaluated after imports, after vi.hoisted) ─────
const { mockInsert, mockUpdate, mockSelect } = mocks;

const baseProfile = {
  id: 'profile-1',
  userId: 'user-1',
  preferredLength: 'moderate' as const,
  formalityLevel: 3,
  directness: 3,
  vocabularyLevel: 'professional' as const,
  wordsPerMinute: 140,
  pauseFrequency: 'moderate' as const,
  pauseDuration: 'short' as const,
  argumentationStyle: 'mixed' as const,
  questionFrequency: 0.3,
  idiomaticExpressions: null,
  openingPatterns: null,
  closingPatterns: null,
  sampleCount: 5,
  createdAt: new Date(),
  updatedAt: new Date(),
};

function setupSelectMock(profileRows: unknown[], observationRows: unknown[] = []) {
  mockSelect.mockImplementation(() => {
    let callCount = 0;
    const chain = {
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockImplementation(() => {
        callCount++;
        if (callCount === 1) return Promise.resolve(profileRows);
        return Promise.resolve(observationRows);
      }),
    };
    return chain;
  });
}

describe('StyleLearningService – learnFromText', () => {
  let service: StyleLearningService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new StyleLearningService();
  });

  it('throws when text is empty', async () => {
    await expect(service.learnFromText({ userId: 'u1', text: '' })).rejects.toThrow('Text is required');
  });

  it('creates a new profile when none exists and persists observation', async () => {
    // First call (getProfile): no rows. Second call (createProfile select): still no rows.
    // createProfile inserts a new profile and then calls getProfile again
    let selectCallIndex = 0;
    mockSelect.mockImplementation(() => ({
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockImplementation(() => {
        selectCallIndex++;
        if (selectCallIndex <= 2) return Promise.resolve([]); // no existing profile
        return Promise.resolve([baseProfile]); // after insert, profile found
      }),
    }));
    mockInsert.mockReturnValue({ values: vi.fn().mockResolvedValue(undefined) });

    await service.learnFromText({ userId: 'user-new', text: 'Could you please clarify the scope?' });

    // insert should be called: once for profile creation, once for observation
    expect(mockInsert).toHaveBeenCalled();
  });

  it('inserts a style observation when profile exists', async () => {
    setupSelectMock([baseProfile]);

    await service.learnFromText({
      userId: 'user-1',
      text: 'I would suggest we review the timeline carefully.',
    });

    expect(mockInsert).toHaveBeenCalled();
    const insertCallArgs = mockInsert.mock.calls.flat();
    // At least one insert (for the observation)
    expect(insertCallArgs.length).toBeGreaterThan(0);
  });

  it('updates profile after learning from text', async () => {
    setupSelectMock([baseProfile]);

    await service.learnFromText({
      userId: 'user-1',
      text: 'Please send me the updated report by end of day.',
    });

    expect(mockUpdate).toHaveBeenCalled();
  });
});

describe('StyleLearningService – getProfile', () => {
  let service: StyleLearningService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new StyleLearningService();
  });

  it('returns null when no profile exists', async () => {
    mockSelect.mockImplementation(() => ({
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([]),
    }));

    const result = await service.getProfile('user-unknown');
    expect(result).toBeNull();
  });

  it('returns hydrated profile when one exists', async () => {
    mockSelect.mockImplementation(() => ({
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([baseProfile]),
    }));

    const result = await service.getProfile('user-1');
    expect(result).not.toBeNull();
    expect(result?.userId).toBe('user-1');
    expect(result?.formalityLevel).toBe(3);
  });
});
