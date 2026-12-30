CREATE TABLE `photos` (
	`id` text PRIMARY KEY NOT NULL,
	`file_name` text NOT NULL,
	`taken_at` text,
	`hidden` integer DEFAULT 0 NOT NULL,
	`added_by_member_id` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`added_by_member_id`) REFERENCES `family_members`(`id`) ON UPDATE no action ON DELETE set null
);
