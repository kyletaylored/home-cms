CREATE TABLE `ingredient_group_memberships` (
	`catalog_id` text NOT NULL,
	`group_id` text NOT NULL,
	PRIMARY KEY(`catalog_id`, `group_id`),
	FOREIGN KEY (`catalog_id`) REFERENCES `ingredient_catalog`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`group_id`) REFERENCES `ingredient_groups`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `ingredient_group_memberships_group_idx` ON `ingredient_group_memberships` (`group_id`);--> statement-breakpoint
CREATE TABLE `ingredient_groups` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`is_allergen` integer DEFAULT 0 NOT NULL,
	`is_builtin` integer DEFAULT 1 NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT (datetime('now'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ingredient_groups_slug_unique` ON `ingredient_groups` (`slug`);--> statement-breakpoint
CREATE INDEX `ingredient_groups_sort_idx` ON `ingredient_groups` (`sort_order`,`name`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_member_avoidances` (
	`id` text PRIMARY KEY NOT NULL,
	`member_id` text NOT NULL,
	`catalog_id` text,
	`group_id` text,
	`avoidance_value` text NOT NULL,
	`reason` text,
	`severity` text DEFAULT 'avoid' NOT NULL,
	`created_at` text DEFAULT (datetime('now')),
	FOREIGN KEY (`member_id`) REFERENCES `family_members`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`catalog_id`) REFERENCES `ingredient_catalog`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`group_id`) REFERENCES `ingredient_groups`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "member_avoidances_target_check" CHECK(NOT ("catalog_id" IS NOT NULL AND "group_id" IS NOT NULL))
);
--> statement-breakpoint
INSERT INTO `__new_member_avoidances`("id", "member_id", "catalog_id", "group_id", "avoidance_value", "reason", "severity", "created_at") SELECT "id", "member_id", NULL, NULL, "avoidance_value", "reason", "severity", "created_at" FROM `member_avoidances`;--> statement-breakpoint
DROP TABLE `member_avoidances`;--> statement-breakpoint
ALTER TABLE `__new_member_avoidances` RENAME TO `member_avoidances`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `member_avoidances_member_catalog_unique` ON `member_avoidances` (`member_id`,`catalog_id`) WHERE "member_avoidances"."catalog_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `member_avoidances_member_group_unique` ON `member_avoidances` (`member_id`,`group_id`) WHERE "member_avoidances"."group_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX `member_avoidances_member_idx` ON `member_avoidances` (`member_id`);