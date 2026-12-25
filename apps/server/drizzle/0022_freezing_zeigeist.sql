ALTER TABLE `chore_assignments` ADD `turn_order` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `chores` ADD `rotation_mode` text DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE `chores` ADD `rotation_index` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `chores` ADD `rotation_anchor_date` text;