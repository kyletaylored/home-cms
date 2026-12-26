ALTER TABLE `calendar_events` ADD `google_snapshot` text;--> statement-breakpoint
ALTER TABLE `calendar_events` ADD `from_google` integer DEFAULT 0 NOT NULL;