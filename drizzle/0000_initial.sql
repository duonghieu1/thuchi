CREATE TABLE `categories` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`name` text NOT NULL,
	`name_key` text NOT NULL,
	PRIMARY KEY(`owner`, `id`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `categories_owner_name_key` ON `categories` (`owner`,`name_key`);--> statement-breakpoint
CREATE TABLE `expenses` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`amount` integer NOT NULL,
	`category` text NOT NULL,
	`note` text NOT NULL,
	`provider` text NOT NULL,
	`status` text NOT NULL,
	`created_at` text NOT NULL,
	`resolved_at` text,
	PRIMARY KEY(`owner`, `id`),
	CONSTRAINT "expenses_amount_range" CHECK("expenses"."amount" BETWEEN 1 AND 999999999999),
	CONSTRAINT "expenses_provider" CHECK("expenses"."provider" IN ('momo', 'mb')),
	CONSTRAINT "expenses_status" CHECK("expenses"."status" IN ('pending', 'paid', 'cancelled'))
);
--> statement-breakpoint
CREATE INDEX `expenses_by_owner_created` ON `expenses` (`owner`,`created_at`);