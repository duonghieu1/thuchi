CREATE TABLE `__new_expenses` (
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
	CONSTRAINT "expenses_amount_range" CHECK("amount" BETWEEN 1 AND 999999999999),
	CONSTRAINT "expenses_provider" CHECK("provider" IN (
		'momo', 'mb', 'vcb', 'bidv', 'icb', 'tcb', 'acb', 'vpb', 'vba', 'tpb', 'ocb', 'vib-2', 'shb', 'hdb', 'lpb'
	)),
	CONSTRAINT "expenses_status" CHECK("status" IN ('pending', 'paid', 'cancelled'))
);
--> statement-breakpoint
INSERT INTO `__new_expenses` (`owner`, `id`, `amount`, `category`, `note`, `provider`, `status`, `created_at`, `resolved_at`)
SELECT `owner`, `id`, `amount`, `category`, `note`, `provider`, `status`, `created_at`, `resolved_at` FROM `expenses`;
--> statement-breakpoint
DROP TABLE `expenses`;
--> statement-breakpoint
ALTER TABLE `__new_expenses` RENAME TO `expenses`;
--> statement-breakpoint
CREATE INDEX `expenses_by_owner_created` ON `expenses` (`owner`,`created_at`);
--> statement-breakpoint
CREATE TABLE `payment_settings` (
	`owner` text PRIMARY KEY NOT NULL,
	`visible_providers` text NOT NULL
);
