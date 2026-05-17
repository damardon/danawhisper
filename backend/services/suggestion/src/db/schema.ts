import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';

// Predefined Phrases Table
export const predefinedPhrases = sqliteTable('predefined_phrases', {
  id: text('id').primaryKey(),
  category: text('category').notNull(),
  text: text('text').notNull(),
  language: text('language').default('en'),
  contextTags: text('context_tags'),
  usageCount: integer('usage_count').default(0),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Learned Phrases Table
export const learnedPhrases = sqliteTable('learned_phrases', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  text: text('text').notNull(),
  category: text('category'),
  frequency: integer('frequency').default(1),
  lastUsed: integer('last_used', { mode: 'timestamp' }),
  context: text('context'),
  projectId: text('project_id'),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Phrase Variations Table
export const phraseVariations = sqliteTable('phrase_variations', {
  id: text('id').primaryKey(),
  basePhraseId: text('base_phrase_id')
    .notNull()
    .references(() => learnedPhrases.id),
  variationText: text('variation_text').notNull(),
  similarityScore: real('similarity_score'),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Type exports
export type PredefinedPhrase = typeof predefinedPhrases.$inferSelect;
export type NewPredefinedPhrase = typeof predefinedPhrases.$inferInsert;

export type LearnedPhrase = typeof learnedPhrases.$inferSelect;
export type NewLearnedPhrase = typeof learnedPhrases.$inferInsert;

export type PhraseVariation = typeof phraseVariations.$inferSelect;
export type NewPhraseVariation = typeof phraseVariations.$inferInsert;

// Made with Bob
