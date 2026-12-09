CREATE TABLE `customer_purchase_items` (
	`purchase_id` text NOT NULL,
	`product_id` text NOT NULL,
	`name` text NOT NULL,
	`quantity` real NOT NULL,
	`sale_unit` text NOT NULL,
	PRIMARY KEY(`purchase_id`, `product_id`),
	FOREIGN KEY (`purchase_id`) REFERENCES `customer_purchases`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "purchase_quantity_positive" CHECK("customer_purchase_items"."quantity">0)
);
--> statement-breakpoint
CREATE TABLE `customer_purchases` (
	`id` text PRIMARY KEY NOT NULL,
	`customer_id` text NOT NULL,
	`purchased_at` integer NOT NULL,
	`reference` text DEFAULT '' NOT NULL,
	`voided_at` integer,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_by` text NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`customer_id`) REFERENCES `customer_accounts`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `purchases_customer_date` ON `customer_purchases` (`customer_id`,`purchased_at`);--> statement-breakpoint
CREATE INDEX `purchases_date` ON `customer_purchases` (`purchased_at`);--> statement-breakpoint
CREATE TABLE `customer_signals` (
	`customer_id` text NOT NULL,
	`product_id` text NOT NULL,
	`favorite` integer DEFAULT 0 NOT NULL,
	`views` integer DEFAULT 0 NOT NULL,
	`viewed_at` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`customer_id`, `product_id`),
	FOREIGN KEY (`customer_id`) REFERENCES `customer_accounts`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `customer_accounts` ADD `recommendations_enabled` integer DEFAULT 1 NOT NULL;