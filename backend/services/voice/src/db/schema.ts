import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';

export const voiceProfiles = sqliteTable('voice_profiles', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().unique(),
  name: text('name').notNull(),
  modelId: text('model_id'), // IBM Watson custom voice model ID
  language: text('language').notNull().default('en-US'),
  gender: text('gender'), // 'male' | 'female' | 'neutral'
  trainingStatus: text('training_status').notNull().default('pending'), // 'pending' | 'training' | 'completed' | 'failed'
  trainingProgress: real('training_progress').default(0),
  audioSamplesCount: integer('audio_samples_count').notNull().default(0),
  totalDuration: integer('total_duration').notNull().default(0), // in seconds
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
});

export const synthesisCache = sqliteTable('synthesis_cache', {
  id: text('id').primaryKey(),
  voiceProfileId: text('voice_profile_id').notNull(),
  textHash: text('text_hash').notNull(), // SHA-256 hash of text + SSML
  text: text('text').notNull(),
  ssml: text('ssml'), // SSML markup if used
  audioUrl: text('audio_url').notNull(),
  audioFormat: text('audio_format').notNull().default('audio/wav'),
  duration: integer('duration'), // in milliseconds
  fileSize: integer('file_size'), // in bytes
  hitCount: integer('hit_count').notNull().default(0),
  lastAccessed: integer('last_accessed', { mode: 'timestamp' }).notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
});

export const audioSamples = sqliteTable('audio_samples', {
  id: text('id').primaryKey(),
  voiceProfileId: text('voice_profile_id').notNull(),
  fileName: text('file_name').notNull(),
  filePath: text('file_path').notNull(),
  duration: integer('duration').notNull(), // in seconds
  fileSize: integer('file_size').notNull(), // in bytes
  sampleRate: integer('sample_rate').notNull().default(16000),
  channels: integer('channels').notNull().default(1),
  format: text('format').notNull().default('wav'),
  transcription: text('transcription'), // Optional transcription of the sample
  quality: real('quality'), // Quality score 0-1
  uploadedAt: integer('uploaded_at', { mode: 'timestamp' }).notNull(),
});

export const synthesisHistory = sqliteTable('synthesis_history', {
  id: text('id').primaryKey(),
  voiceProfileId: text('voice_profile_id').notNull(),
  text: text('text').notNull(),
  ssml: text('ssml'),
  audioUrl: text('audio_url').notNull(),
  duration: integer('duration'),
  sessionId: text('session_id'),
  context: text('context'), // JSON string
  timestamp: integer('timestamp', { mode: 'timestamp' }).notNull(),
});

export type VoiceProfile = typeof voiceProfiles.$inferSelect;
export type NewVoiceProfile = typeof voiceProfiles.$inferInsert;
export type SynthesisCache = typeof synthesisCache.$inferSelect;
export type NewSynthesisCache = typeof synthesisCache.$inferInsert;
export type AudioSample = typeof audioSamples.$inferSelect;
export type NewAudioSample = typeof audioSamples.$inferInsert;
export type SynthesisHistory = typeof synthesisHistory.$inferSelect;
export type NewSynthesisHistory = typeof synthesisHistory.$inferInsert;

// Made with Bob
