CREATE TABLE `notification_preferences` (
	`member_id` text NOT NULL,
	`type` text NOT NULL,
	`enabled` integer NOT NULL,
	PRIMARY KEY(`member_id`, `type`),
	FOREIGN KEY (`member_id`) REFERENCES `family_members`(`id`) ON UPDATE no action ON DELETE cascade
);
