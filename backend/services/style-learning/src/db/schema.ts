import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';

export const styleProfiles = sqliteTable('style_profiles', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().unique(),
  preferredLength: text('preferred_length').notNull().default('moderate'),
  formalityLevel: integer('formality_level').notNull().default(3),
  directness: integer('directness').notNull().default(3),
  vocabularyLevel: text('vocabulary_level').notNull().default('professional'),
  wordsPerMinute: integer('words_per_minute').notNull().default(140),
  pauseFrequency: text('pause_frequency').notNull().default('moderate'),
  pauseDuration: text('pause_duration').notNull().default('short'),
  argumentationStyle: text('argumentation_style').notNull().default('mixed'),
  questionFrequency: real('question_frequency').notNull().default(0.3),
  idiomaticExpressions: text('idiomatic_expressions'),
  openingPatterns: text('opening_patterns'),
  closingPatterns: text('closing_patterns'),
  sampleCount: integer('sample_count').notNull().default(0),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
});

export const styleObservations = sqliteTable('style_observations', {
  id: text('id').primaryKey(),
  styleProfileId: text('style_profile_id').notNull(),
  sessionId: text('session_id'),
  source: text('source').notNull(),
  text: text('text').notNull(),
  wordCount: integer('word_count').notNull(),
  sentenceCount: integer('sentence_count').notNull(),
  questionCount: integer('question_count').notNull(),
  formalityScore: real('formality_score').notNull().default(0.5),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
});

export type StyleProfile = typeof styleProfiles.$inferSelect;
export type NewStyleProfile = typeof styleProfiles.$inferInsert;
export type StyleObservation = typeof styleObservations.$inferSelect;
export type NewStyleObservation = typeof styleObservations.$inferInsert;
