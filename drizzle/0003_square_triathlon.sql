CREATE TABLE `account_rate_limits` (
	`key` text PRIMARY KEY NOT NULL,
	`hits` integer NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `account_rate_expiry` ON `account_rate_limits` (`expires_at`);--> statement-breakpoint
CREATE TABLE `account_sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`principal_id` text NOT NULL,
	`kind` text NOT NULL,
	`auth_version` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT "account_session_kind" CHECK("account_sessions"."kind" IN ('customer','master'))
);
--> statement-breakpoint
CREATE INDEX `account_sessions_principal` ON `account_sessions` (`principal_id`);--> statement-breakpoint
CREATE INDEX `account_sessions_expiry` ON `account_sessions` (`expires_at`);--> statement-breakpoint
CREATE TABLE `customer_accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`profile_json` text NOT NULL,
	`email_verified` integer DEFAULT 0 NOT NULL,
	`auth_version` integer DEFAULT 1 NOT NULL,
	`recovery_hash` text NOT NULL,
	`reset_hash` text,
	`reset_expires` integer,
	`verify_hash` text,
	`verify_expires` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `customer_email_unique` ON `customer_accounts` (`email`);