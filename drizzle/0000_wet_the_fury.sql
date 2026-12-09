CREATE TABLE `product_audit` (
	`id` text PRIMARY KEY NOT NULL,
	`product_id` text NOT NULL,
	`actor_id` text NOT NULL,
	`action` text NOT NULL,
	`before_json` text,
	`after_json` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `product_audit_created` ON `product_audit` (`created_at`);--> statement-breakpoint
CREATE TABLE `products` (
	`id` text PRIMARY KEY NOT NULL,
	`sku` text NOT NULL,
	`name` text NOT NULL,
	`category` text NOT NULL,
	`unit` text NOT NULL,
	`description` text NOT NULL,
	`price_cents` integer NOT NULL,
	`compare_price_cents` integer DEFAULT 0 NOT NULL,
	`stock` integer DEFAULT 0 NOT NULL,
	`active` integer DEFAULT 0 NOT NULL,
	`image_url` text DEFAULT '/assets/product-placeholder.svg' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`last_change_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "products_price_valid" CHECK("products"."price_cents" > 0 AND "products"."price_cents" <= 1000000000),
	CONSTRAINT "products_compare_valid" CHECK("products"."compare_price_cents" = 0 OR "products"."compare_price_cents" >= "products"."price_cents"),
	CONSTRAINT "products_stock_valid" CHECK("products"."stock" >= 0 AND "products"."stock" <= 1000000),
	CONSTRAINT "products_active_valid" CHECK("products"."active" IN (0,1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `products_sku_unique` ON `products` (`sku`);--> statement-breakpoint
CREATE INDEX `products_active_category` ON `products` (`active`,`category`);