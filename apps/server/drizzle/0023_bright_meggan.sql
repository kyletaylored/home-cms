CREATE TABLE `device_pairing_codes` (
	`id` text PRIMARY KEY NOT NULL,
	`device_id` text NOT NULL,
	`code_hash` text NOT NULL,
	`link_token_hash` text NOT NULL,
	`expires_at` text NOT NULL,
	`consumed_at` text,
	`created_at` text DEFAULT (datetime('now')),
	FOREIGN KEY (`device_id`) REFERENCES `devices`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `device_pairing_codes_code_hash_unique` ON `device_pairing_codes` (`code_hash`);--> statement-breakpoint
CREATE UNIQUE INDEX `device_pairing_codes_link_token_hash_unique` ON `device_pairing_codes` (`link_token_hash`);--> statement-breakpoint
CREATE INDEX `device_pairing_codes_device_idx` ON `device_pairing_codes` (`device_id`);--> statement-breakpoint
CREATE TABLE `devices` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`token_hash` text,
	`added_by_member_id` text,
	`last_seen_at` text,
	`revoked_at` text,
	`created_at` text DEFAULT (datetime('now')),
	FOREIGN KEY (`added_by_member_id`) REFERENCES `family_members`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `devices_token_hash_unique` ON `devices` (`token_hash`);