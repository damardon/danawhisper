CREATE TABLE `learned_phrases` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`phrase` text NOT NULL,
	`translation` text NOT NULL,
	`category` text NOT NULL,
	`context` text,
	`frequency` integer DEFAULT 1 NOT NULL,
	`last_used` integer,
	`confidence` real DEFAULT 0.5 NOT NULL,
	`is_auto_learned` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `phrase_categories` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`icon` text,
	`color` text,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `phrase_usage_history` (
	`id` text PRIMARY KEY NOT NULL,
	`phrase_id` text NOT NULL,
	`session_id` text NOT NULL,
	`context` text,
	`was_effective` integer,
	`user_feedback` text,
	`timestamp` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `phrase_variations` (
	`id` text PRIMARY KEY NOT NULL,
	`base_phrase_id` text NOT NULL,
	`variation` text NOT NULL,
	`similarity_score` real NOT NULL,
	`usage_count` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `phrase_categories_name_unique` ON `phrase_categories` (`name`);