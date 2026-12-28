CREATE TABLE `assistant_actions` (
	`id` text PRIMARY KEY NOT NULL,
	`connection_id` text,
	`connection_name` text NOT NULL,
	`member_id` text,
	`tool` text NOT NULL,
	`summary` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`connection_id`) REFERENCES `mcp_connections`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`member_id`) REFERENCES `family_members`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `assistant_actions_created_idx` ON `assistant_actions` (`created_at`);--> statement-breakpoint
CREATE INDEX `assistant_actions_connection_idx` ON `assistant_actions` (`connection_id`);--> statement-breakpoint
CREATE TABLE `mcp_connections` (
	`id` text PRIMARY KEY NOT NULL,
	`member_id` text NOT NULL,
	`created_by_member_id` text,
	`name` text NOT NULL,
	`permissions` text NOT NULL,
	`token_hash` text,
	`last_used_at` text,
	`revoked_at` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`member_id`) REFERENCES `family_members`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by_member_id`) REFERENCES `family_members`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `mcp_connections_token_hash_unique` ON `mcp_connections` (`token_hash`);--> statement-breakpoint
CREATE INDEX `mcp_connections_member_idx` ON `mcp_connections` (`member_id`);