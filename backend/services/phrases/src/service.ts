import { db, schema } from './db/index.js';
import { eq, and, desc, like, inArray } from 'drizzle-orm';
import { randomUUID } from 'crypto';

const PRESET_USER_ID = '00000000-0000-0000-0000-000000000000';

export class PhrasesService {
  async addPhrase(data: {
    userId: string;
    phrase: string;
    translation: string;
    category: string;
    context?: Record<string, any>;
    isAutoLearned?: boolean;
  }) {
    const now = new Date();
    const phrase = {
      id: randomUUID(),
      userId: data.userId,
      phrase: data.phrase,
      translation: data.translation,
      category: data.category,
      context: data.context ? JSON.stringify(data.context) : null,
      frequency: 1,
      lastUsed: now,
      confidence: 0.5,
      isAutoLearned: data.isAutoLearned ?? false,
      createdAt: now,
      updatedAt: now,
    };

    await db.insert(schema.learnedPhrases).values(phrase);
    return phrase;
  }

  async getPhrase(id: string) {
    const phrases = await db
      .select()
      .from(schema.learnedPhrases)
      .where(eq(schema.learnedPhrases.id, id))
      .limit(1);

    if (phrases.length === 0) return null;

    const phrase = phrases[0]!;
    return {
      ...phrase,
      context: phrase.context ? JSON.parse(phrase.context) : null,
    };
  }

  async getUserPhrases(userId: string, category?: string) {
    const userScopeCondition = inArray(schema.learnedPhrases.userId, [userId, PRESET_USER_ID]);
    const whereCondition = category
      ? and(
          userScopeCondition,
          eq(schema.learnedPhrases.category, category)
        )
      : userScopeCondition;

    const phrases = await db
      .select()
      .from(schema.learnedPhrases)
      .where(whereCondition)
      .orderBy(desc(schema.learnedPhrases.frequency));

    return phrases.map(phrase => ({
      ...phrase,
      context: phrase.context ? JSON.parse(phrase.context) : null,
    }));
  }

  async searchPhrases(userId: string, searchTerm: string) {
    const phrases = await db
      .select()
      .from(schema.learnedPhrases)
      .where(
        and(
          inArray(schema.learnedPhrases.userId, [userId, PRESET_USER_ID]),
          like(schema.learnedPhrases.phrase, `%${searchTerm}%`)
        )
      )
      .orderBy(desc(schema.learnedPhrases.frequency));

    return phrases.map(phrase => ({
      ...phrase,
      context: phrase.context ? JSON.parse(phrase.context) : null,
    }));
  }

  async incrementUsage(phraseId: string) {
    const phrases = await db
      .select()
      .from(schema.learnedPhrases)
      .where(eq(schema.learnedPhrases.id, phraseId))
      .limit(1);

    if (phrases.length === 0) return null;

    const phrase = phrases[0]!;
    const newFrequency = phrase.frequency + 1;
    const now = new Date();

    // Auto-categorize if frequency reaches threshold of 3
    const shouldAutoCategorize = !phrase.isAutoLearned && newFrequency >= 3;

    await db
      .update(schema.learnedPhrases)
      .set({
        frequency: newFrequency,
        lastUsed: now,
        updatedAt: now,
        isAutoLearned: shouldAutoCategorize ? true : phrase.isAutoLearned,
      })
      .where(eq(schema.learnedPhrases.id, phraseId));

    return {
      ...phrase,
      frequency: newFrequency,
      lastUsed: now,
      isAutoLearned: shouldAutoCategorize ? true : phrase.isAutoLearned,
    };
  }

  async addVariation(data: {
    basePhraseId: string;
    variation: string;
    similarityScore: number;
  }) {
    const variation = {
      id: randomUUID(),
      basePhraseId: data.basePhraseId,
      variation: data.variation,
      similarityScore: data.similarityScore,
      usageCount: 0,
      createdAt: new Date(),
    };

    await db.insert(schema.phraseVariations).values(variation);
    return variation;
  }

  async getVariations(basePhraseId: string) {
    return await db
      .select()
      .from(schema.phraseVariations)
      .where(eq(schema.phraseVariations.basePhraseId, basePhraseId))
      .orderBy(desc(schema.phraseVariations.similarityScore));
  }

  async recordUsage(data: {
    phraseId: string;
    sessionId: string;
    context?: Record<string, any>;
    wasEffective?: boolean;
    userFeedback?: string;
  }) {
    const usage = {
      id: randomUUID(),
      phraseId: data.phraseId,
      sessionId: data.sessionId,
      context: data.context ? JSON.stringify(data.context) : null,
      wasEffective: data.wasEffective ?? null,
      userFeedback: data.userFeedback ?? null,
      timestamp: new Date(),
    };

    await db.insert(schema.phraseUsageHistory).values(usage);
    
    // Increment phrase usage
    await this.incrementUsage(data.phraseId);

    return usage;
  }

  async getUsageHistory(phraseId: string, limit: number = 50) {
    const history = await db
      .select()
      .from(schema.phraseUsageHistory)
      .where(eq(schema.phraseUsageHistory.phraseId, phraseId))
      .orderBy(desc(schema.phraseUsageHistory.timestamp))
      .limit(limit);

    return history.map(entry => ({
      ...entry,
      context: entry.context ? JSON.parse(entry.context) : null,
    }));
  }

  async getCategories() {
    return await db
      .select()
      .from(schema.phraseCategories)
      .orderBy(schema.phraseCategories.sortOrder);
  }

  async addCategory(data: {
    name: string;
    description?: string;
    icon?: string;
    color?: string;
    sortOrder?: number;
  }) {
    const category = {
      id: randomUUID(),
      name: data.name,
      description: data.description ?? null,
      icon: data.icon ?? null,
      color: data.color ?? null,
      sortOrder: data.sortOrder ?? 0,
      createdAt: new Date(),
    };

    await db.insert(schema.phraseCategories).values(category);
    return category;
  }

  async deletePhrase(id: string) {
    await db.delete(schema.learnedPhrases).where(eq(schema.learnedPhrases.id, id));
  }

  async updatePhrase(id: string, data: {
    phrase?: string;
    translation?: string;
    category?: string;
    confidence?: number;
  }) {
    const now = new Date();
    await db
      .update(schema.learnedPhrases)
      .set({
        ...data,
        updatedAt: now,
      })
      .where(eq(schema.learnedPhrases.id, id));

    return this.getPhrase(id);
  }
}

export const phrasesService = new PhrasesService();

// Made with Bob
