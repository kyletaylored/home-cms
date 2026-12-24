CREATE TABLE `scheduled_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`last_status` text,
	`last_started_at` text,
	`last_finished_at` text,
	`last_duration_ms` integer,
	`last_summary` text,
	`last_error` text,
	`updated_at` text DEFAULT (datetime('now'))
);
