CREATE TABLE `context_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`session_id` text NOT NULL,
	`timestamp` integer NOT NULL,
	`speaker` text,
	`content` text NOT NULL,
	`content_type` text NOT NULL,
	`metadata` text,
	`relevance_score` real DEFAULT 1,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `context_relations` (
	`id` text PRIMARY KEY NOT NULL,
	`source_entry_id` text NOT NULL,
	`target_entry_id` text NOT NULL,
	`relation_type` text NOT NULL,
	`strength` real DEFAULT 0.5 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `context_summaries` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`session_id` text NOT NULL,
	`summary` text NOT NULL,
	`key_topics` text NOT NULL,
	`participants` text NOT NULL,
	`start_time` integer NOT NULL,
	`end_time` integer,
	`entry_count` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
