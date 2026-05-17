CREATE TABLE `style_profiles` (
  `id` text PRIMARY KEY NOT NULL,
  `user_id` text NOT NULL UNIQUE,
  `preferred_length` text NOT NULL DEFAULT 'moderate',
  `formality_level` integer NOT NULL DEFAULT 3,
  `directness` integer NOT NULL DEFAULT 3,
  `vocabulary_level` text NOT NULL DEFAULT 'professional',
  `words_per_minute` integer NOT NULL DEFAULT 140,
  `pause_frequency` text NOT NULL DEFAULT 'moderate',
  `pause_duration` text NOT NULL DEFAULT 'short',
  `argumentation_style` text NOT NULL DEFAULT 'mixed',
  `question_frequency` real NOT NULL DEFAULT 0.3,
  `idiomatic_expressions` text,
  `opening_patterns` text,
  `closing_patterns` text,
  `sample_count` integer NOT NULL DEFAULT 0,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `style_observations` (
  `id` text PRIMARY KEY NOT NULL,
  `style_profile_id` text NOT NULL,
  `session_id` text,
  `source` text NOT NULL,
  `text` text NOT NULL,
  `word_count` integer NOT NULL,
  `sentence_count` integer NOT NULL,
  `question_count` integer NOT NULL,
  `formality_score` real NOT NULL DEFAULT 0.5,
  `created_at` integer NOT NULL
);
