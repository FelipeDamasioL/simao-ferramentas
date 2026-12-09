CREATE TABLE `shipping_quotes` (
	`id` text PRIMARY KEY NOT NULL,
	`fingerprint` text NOT NULL,
	`postal_code` text NOT NULL,
	`result_json` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `shipping_quotes_lookup` ON `shipping_quotes` (`fingerprint`,`postal_code`,`expires_at`);--> statement-breakpoint
CREATE INDEX `shipping_quotes_expiry` ON `shipping_quotes` (`expires_at`);--> statement-breakpoint
CREATE TABLE `shipping_settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`data_json` text NOT NULL,
	`token_encrypted` text DEFAULT '' NOT NULL,
	`tested_at` integer DEFAULT 0 NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`updated_at` integer NOT NULL,
	`updated_by` text NOT NULL,
	CONSTRAINT "shipping_settings_singleton" CHECK("shipping_settings"."id"=1)
);
--> statement-breakpoint
ALTER TABLE `products` ADD `shipping_json` text DEFAULT '{"mode":"consult"}' NOT NULL;