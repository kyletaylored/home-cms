CREATE TABLE `shopping_list_checks` (
	`id` text PRIMARY KEY NOT NULL,
	`week_start` text NOT NULL,
	`catalog_id` text NOT NULL,
	`checked_by_member_id` text,
	`checked_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`catalog_id`) REFERENCES `ingredient_catalog`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`checked_by_member_id`) REFERENCES `family_members`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `shopping_list_checks_week_catalog_unique` ON `shopping_list_checks` (`week_start`,`catalog_id`);