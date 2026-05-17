CREATE TABLE IF NOT EXISTS `audio_samples` (
	`id` text PRIMARY KEY NOT NULL,
	`voice_profile_id` text NOT NULL,
	`file_name` text NOT NULL,
	`file_path` text NOT NULL,
	`duration` integer NOT NULL,
	`file_size` integer NOT NULL,
	`sample_rate` integer DEFAULT 16000 NOT NULL,
	`channels` integer DEFAULT 1 NOT NULL,
	`format` text DEFAULT 'wav' NOT NULL,
	`transcription` text,
	`quality` real,
	`uploaded_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `synthesis_cache` (
	`id` text PRIMARY KEY NOT NULL,
	`voice_profile_id` text NOT NULL,
	`text_hash` text NOT NULL,
	`text` text NOT NULL,
	`ssml` text,
	`audio_url` text NOT NULL,
	`audio_format` text DEFAULT 'audio/wav' NOT NULL,
	`duration` integer,
	`file_size` integer,
	`hit_count` integer DEFAULT 0 NOT NULL,
	`last_accessed` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `synthesis_history` (
	`id` text PRIMARY KEY NOT NULL,
	`voice_profile_id` text NOT NULL,
	`text` text NOT NULL,
	`ssml` text,
	`audio_url` text NOT NULL,
	`duration` integer,
	`session_id` text,
	`context` text,
	`timestamp` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `voice_profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`model_id` text,
	`language` text DEFAULT 'en-US' NOT NULL,
	`gender` text,
	`training_status` text DEFAULT 'pending' NOT NULL,
	`training_progress` real DEFAULT 0,
	`audio_samples_count` integer DEFAULT 0 NOT NULL,
	`total_duration` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `voice_profiles_user_id_unique` ON `voice_profiles` (`user_id`);