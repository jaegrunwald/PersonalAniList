CREATE TABLE `anime` (
	`id` integer PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`picture` text,
	`mean` real,
	`num_episodes` integer,
	`avg_duration_sec` integer,
	`media_type` text,
	`genres` text DEFAULT '[]' NOT NULL,
	`studios` text DEFAULT '[]' NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `list_entries` (
	`username` text NOT NULL,
	`anime_id` integer NOT NULL,
	`status` text NOT NULL,
	`score` integer DEFAULT 0 NOT NULL,
	`episodes_watched` integer DEFAULT 0 NOT NULL,
	`start_date` text,
	`finish_date` text,
	PRIMARY KEY(`username`, `anime_id`),
	FOREIGN KEY (`username`) REFERENCES `users`(`username`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`anime_id`) REFERENCES `anime`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `users` (
	`username` text PRIMARY KEY NOT NULL,
	`display_name` text NOT NULL,
	`last_synced_at` integer
);
