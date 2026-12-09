CREATE TABLE `catalog_settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`show_prices` integer DEFAULT 0 NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`updated_at` integer DEFAULT 0 NOT NULL,
	`updated_by` text DEFAULT '' NOT NULL,
	CONSTRAINT "catalog_settings_singleton" CHECK("catalog_settings"."id" = 1),
	CONSTRAINT "catalog_settings_show_prices_valid" CHECK("catalog_settings"."show_prices" IN (0,1))
);
--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_products` (
	`id` text PRIMARY KEY NOT NULL,
	`sku` text NOT NULL,
	`name` text NOT NULL,
	`category` text NOT NULL,
	`brand` text DEFAULT '' NOT NULL,
	`unit` text NOT NULL,
	`description` text NOT NULL,
	`price_cents` integer,
	`compare_price_cents` integer DEFAULT 0 NOT NULL,
	`stock` real DEFAULT 0,
	`sale_unit` text DEFAULT 'unit' NOT NULL,
	`active` integer DEFAULT 0 NOT NULL,
	`removed_at` integer,
	`image_url` text DEFAULT '/assets/product-placeholder.svg' NOT NULL,
	`image_illustrative` integer DEFAULT 0 NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`last_change_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "products_price_valid" CHECK("__new_products"."price_cents" IS NULL OR ("__new_products"."price_cents" > 0 AND "__new_products"."price_cents" <= 1000000000)),
	CONSTRAINT "products_compare_valid" CHECK("__new_products"."compare_price_cents" = 0 OR ("__new_products"."price_cents" IS NOT NULL AND "__new_products"."compare_price_cents" >= "__new_products"."price_cents")),
	CONSTRAINT "products_stock_valid" CHECK("__new_products"."stock" IS NULL OR ("__new_products"."stock" >= 0 AND "__new_products"."stock" <= 1000000)),
	CONSTRAINT "products_sale_unit_valid" CHECK("__new_products"."sale_unit" IN ('unit','kg')),
	CONSTRAINT "products_active_valid" CHECK("__new_products"."active" IN (0,1))
);
--> statement-breakpoint
INSERT INTO `__new_products`("id", "sku", "name", "category", "brand", "unit", "description", "price_cents", "compare_price_cents", "stock", "sale_unit", "active", "removed_at", "image_url", "image_illustrative", "version", "last_change_id", "created_at", "updated_at") SELECT "id", "sku", "name", "category", "brand", "unit", "description", "price_cents", "compare_price_cents", "stock", 'unit', "active", "removed_at", "image_url", "image_illustrative", "version", "last_change_id", "created_at", "updated_at" FROM `products`;--> statement-breakpoint
DROP TABLE `products`;--> statement-breakpoint
ALTER TABLE `__new_products` RENAME TO `products`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `products_sku_unique` ON `products` (`sku`);--> statement-breakpoint
CREATE INDEX `products_active_category` ON `products` (`active`,`category`);
