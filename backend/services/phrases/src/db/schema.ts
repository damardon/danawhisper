import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';

export const learnedPhrases = sqliteTable('learned_phrases', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  phrase: text('phrase').notNull(),
  translation: text('translation').notNull(),
  category: text('category').notNull(), // 'greeting' | 'agreement' | 'disagreement' | 'question' | 'transition' | 'closing' | 'custom'
  context: text('context'), // JSON string with usage context
  frequency: integer('frequency').notNull().default(1),
  lastUsed: integer('last_used', { mode: 'timestamp' }),
  confidence: real('confidence').notNull().default(0.5),
  isAutoLearned: integer('is_auto_learned', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
});

export const phraseVariations = sqliteTable('phrase_variations', {
  id: text('id').primaryKey(),
  basePhraseId: text('base_phrase_id').notNull(),
  variation: text('variation').notNull(),
  similarityScore: real('similarity_score').notNull(), // 0.0 to 1.0
  usageCount: integer('usage_count').notNull().default(0),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
});

export const phraseUsageHistory = sqliteTable('phrase_usage_history', {
  id: text('id').primaryKey(),
  phraseId: text('phrase_id').notNull(),
  sessionId: text('session_id').notNull(),
  context: text('context'), // JSON string
  wasEffective: integer('was_effective', { mode: 'boolean' }),
  userFeedback: text('user_feedback'),
  timestamp: integer('timestamp', { mode: 'timestamp' }).notNull(),
});

export const phraseCategories = sqliteTable('phrase_categories', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  description: text('description'),
  icon: text('icon'),
  color: text('color'),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
});

export type LearnedPhrase = typeof learnedPhrases.$inferSelect;
export type NewLearnedPhrase = typeof learnedPhrases.$inferInsert;
export type PhraseVariation = typeof phraseVariations.$inferSelect;
export type NewPhraseVariation = typeof phraseVariations.$inferInsert;
export type PhraseUsageHistory = typeof phraseUsageHistory.$inferSelect;
export type NewPhraseUsageHistory = typeof phraseUsageHistory.$inferInsert;
export type PhraseCategory = typeof phraseCategories.$inferSelect;
export type NewPhraseCategory = typeof phraseCategories.$inferInsert;

// Made with Bob
