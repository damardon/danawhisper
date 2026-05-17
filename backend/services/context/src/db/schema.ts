import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';

export const contextEntries = sqliteTable('context_entries', {
  id: text('id').primaryKey(),
  projectId: text('project_id').notNull(),
  sessionId: text('session_id').notNull(),
  timestamp: integer('timestamp', { mode: 'timestamp' }).notNull(),
  speaker: text('speaker'),
  content: text('content').notNull(),
  contentType: text('content_type').notNull(), // 'transcription' | 'suggestion' | 'intervention'
  metadata: text('metadata'), // JSON string
  relevanceScore: real('relevance_score').default(1.0),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
});

export const contextSummaries = sqliteTable('context_summaries', {
  id: text('id').primaryKey(),
  projectId: text('project_id').notNull(),
  sessionId: text('session_id').notNull(),
  summary: text('summary').notNull(),
  keyTopics: text('key_topics').notNull(), // JSON array
  participants: text('participants').notNull(), // JSON array
  startTime: integer('start_time', { mode: 'timestamp' }).notNull(),
  endTime: integer('end_time', { mode: 'timestamp' }),
  entryCount: integer('entry_count').notNull().default(0),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
});

export const contextRelations = sqliteTable('context_relations', {
  id: text('id').primaryKey(),
  sourceEntryId: text('source_entry_id').notNull(),
  targetEntryId: text('target_entry_id').notNull(),
  relationType: text('relation_type').notNull(), // 'reference' | 'continuation' | 'contradiction' | 'clarification'
  strength: real('strength').notNull().default(0.5),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
});

export type ContextEntry = typeof contextEntries.$inferSelect;
export type NewContextEntry = typeof contextEntries.$inferInsert;
export type ContextSummary = typeof contextSummaries.$inferSelect;
export type NewContextSummary = typeof contextSummaries.$inferInsert;
export type ContextRelation = typeof contextRelations.$inferSelect;
export type NewContextRelation = typeof contextRelations.$inferInsert;

// Made with Bob
