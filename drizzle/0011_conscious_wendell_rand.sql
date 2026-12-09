CREATE TABLE `master_credentials` (
	`id` integer PRIMARY KEY NOT NULL,
	`password_hash` text NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "master_credentials_singleton" CHECK("master_credentials"."id"=1)
);
--> statement-breakpoint
CREATE TABLE `master_login_challenges` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`code_hash` text NOT NULL,
	`auth_version` text NOT NULL,
	`expires_at` integer NOT NULL,
	`tries` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `master_challenge_expiry` ON `master_login_challenges` (`expires_at`);