import { db, schema } from './db/index.js';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'crypto';

function countWords(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function countSentences(text: string) {
  const matches = text.match(/[.!?]+/g);
  return Math.max(1, matches?.length ?? 1);
}

function countQuestions(text: string) {
  return (text.match(/\?/g) || []).length;
}

function formalityScore(text: string) {
  const lower = text.toLowerCase();
  const formalMarkers = ['please', 'could you', 'would you', 'thank you', 'i would', 'i suggest'];
  const casualMarkers = ['hey', 'gonna', 'kinda', 'yeah', 'sure thing'];
  const formalHits = formalMarkers.filter((marker) => lower.includes(marker)).length;
  const casualHits = casualMarkers.filter((marker) => lower.includes(marker)).length;
  return Math.max(0, Math.min(1, 0.5 + formalHits * 0.1 - casualHits * 0.1));
}

function inferPreferredLength(avgWords: number) {
  if (avgWords < 8) return 'concise';
  if (avgWords > 16) return 'detailed';
  return 'moderate';
}

function inferVocabularyLevel(avgWords: number) {
  if (avgWords < 8) return 'simple';
  if (avgWords > 16) return 'technical';
  return 'professional';
}

export class StyleLearningService {
  async getProfile(userId: string) {
    const rows = await db
      .select()
      .from(schema.styleProfiles)
      .where(eq(schema.styleProfiles.userId, userId))
      .limit(1);

    if (rows.length === 0) {
      return null;
    }

    return this.hydrateProfile(rows[0]!);
  }

  async learnFromText(data: {
    userId: string;
    sessionId?: string;
    source?: string;
    text: string;
  }) {
    const text = data.text.trim();
    if (!text) {
      throw new Error('Text is required');
    }

    let profile = await this.getProfile(data.userId);
    if (!profile) {
      profile = await this.createProfile(data.userId);
    }

    const now = new Date();
    const wordCount = countWords(text);
    const sentenceCount = countSentences(text);
    const questionCount = countQuestions(text);
    const observedFormality = formalityScore(text);
    const observationId = randomUUID();

    await db.insert(schema.styleObservations).values({
      id: observationId,
      styleProfileId: profile.id,
      sessionId: data.sessionId ?? null,
      source: data.source || 'transcription',
      text,
      wordCount,
      sentenceCount,
      questionCount,
      formalityScore: observedFormality,
      createdAt: now,
    });

    const sampleCount = profile.sampleCount + 1;
    const averageWords = Math.round((profile.wordsPerMinute / 60) + wordCount / Math.max(1, sentenceCount));
    const updatedProfile = {
      preferredLength: inferPreferredLength(averageWords),
      formalityLevel: Math.max(1, Math.min(5, Math.round((profile.formalityLevel + observedFormality * 5) / 2))),
      directness: Math.max(1, Math.min(5, Math.round((profile.directness + (questionCount > 0 ? 3 : 4)) / 2))),
      vocabularyLevel: inferVocabularyLevel(wordCount / Math.max(1, sentenceCount)),
      wordsPerMinute: Math.max(90, Math.min(220, Math.round((profile.wordsPerMinute * 0.85) + (wordCount * 2)))),
      pauseFrequency: questionCount > 1 ? 'frequent' : profile.pauseFrequency,
      pauseDuration: wordCount > 18 ? 'medium' : profile.pauseDuration,
      argumentationStyle: questionCount > 0 ? 'mixed' : profile.argumentationStyle,
      questionFrequency: Math.max(0, Math.min(1, (profile.questionFrequency * 0.7) + (questionCount / Math.max(1, sentenceCount)) * 0.3)),
      sampleCount,
      updatedAt: now,
    };

    if (profile) {
      await db
        .update(schema.styleProfiles)
        .set(updatedProfile)
        .where(eq(schema.styleProfiles.id, profile.id));
    }

    const refreshed = await this.getProfile(data.userId);
    return refreshed;
  }

  async createProfile(userId: string) {
    const now = new Date();
    const existing = await this.getProfile(userId);
    if (existing) {
      return existing;
    }

    const profile = {
      id: randomUUID(),
      userId,
      preferredLength: 'moderate',
      formalityLevel: 3,
      directness: 3,
      vocabularyLevel: 'professional',
      wordsPerMinute: 140,
      pauseFrequency: 'moderate',
      pauseDuration: 'short',
      argumentationStyle: 'mixed',
      questionFrequency: 0.3,
      idiomaticExpressions: JSON.stringify([]),
      openingPatterns: JSON.stringify([]),
      closingPatterns: JSON.stringify([]),
      sampleCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    await db.insert(schema.styleProfiles).values(profile);
    return this.hydrateProfile(profile);
  }

  private hydrateProfile(profile: {
    id: string;
    userId: string;
    preferredLength: string;
    formalityLevel: number;
    directness: number;
    vocabularyLevel: string;
    wordsPerMinute: number;
    pauseFrequency: string;
    pauseDuration: string;
    argumentationStyle: string;
    questionFrequency: number;
    idiomaticExpressions: string | null;
    openingPatterns: string | null;
    closingPatterns: string | null;
    sampleCount: number;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      ...profile,
      idiomaticExpressions: profile.idiomaticExpressions ? JSON.parse(profile.idiomaticExpressions) : [],
      openingPatterns: profile.openingPatterns ? JSON.parse(profile.openingPatterns) : [],
      closingPatterns: profile.closingPatterns ? JSON.parse(profile.closingPatterns) : [],
    };
  }
}

export const styleLearningService = new StyleLearningService();
