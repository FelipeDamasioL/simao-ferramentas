CREATE TABLE `account_login_security` (
	`key` text PRIMARY KEY NOT NULL,
	`hits` integer NOT NULL,
	`generation` text NOT NULL,
	`code_hash` text,
	`code_expires` integer,
	`code_tries` integer DEFAULT 0 NOT NULL,
	`last_sent_at` integer DEFAULT 0 NOT NULL
);
