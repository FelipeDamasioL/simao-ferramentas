CREATE TABLE `management_audit` (
	`id` text PRIMARY KEY NOT NULL,
	`actor_id` text NOT NULL,
	`subject_id` text NOT NULL,
	`action` text NOT NULL,
	`detail_json` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `management_audit_date` ON `management_audit` (`created_at`);--> statement-breakpoint
CREATE TABLE `marketing_rules` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`rule_key` text,
	`data_json` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`updated_at` integer NOT NULL,
	`updated_by` text NOT NULL,
	`change_id` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `marketing_kind` ON `marketing_rules` (`kind`);--> statement-breakpoint
CREATE UNIQUE INDEX `marketing_rule_key` ON `marketing_rules` (`rule_key`);--> statement-breakpoint
CREATE TABLE `quote_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`customer_id` text,
	`store_index` integer NOT NULL,
	`snapshot_json` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `quote_requests_date` ON `quote_requests` (`created_at`);--> statement-breakpoint
ALTER TABLE `customer_accounts` ADD `must_change_password` integer DEFAULT 0 NOT NULL;