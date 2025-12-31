CREATE TABLE `battle_history` (
	`id` text PRIMARY KEY NOT NULL,
	`player1_id` text NOT NULL,
	`player2_id` text NOT NULL,
	`winner_id` text,
	`player1_score` integer NOT NULL,
	`player2_score` integer NOT NULL,
	`total_rounds` integer NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`player1_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`player2_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`winner_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `deck_cards` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`deck_id` text NOT NULL,
	`card_id` text NOT NULL,
	`position` integer NOT NULL,
	FOREIGN KEY (`deck_id`) REFERENCES `player_decks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `player_cards` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`player_id` text NOT NULL,
	`card_id` text NOT NULL,
	`num_owned` integer DEFAULT 1 NOT NULL,
	`win_count` integer DEFAULT 0 NOT NULL,
	`lose_count` integer DEFAULT 0 NOT NULL,
	`acquired_date` text NOT NULL,
	`highest_hp` integer DEFAULT 0 NOT NULL,
	`highest_c` integer DEFAULT 0 NOT NULL,
	`highest_t` integer DEFAULT 0 NOT NULL,
	`highest_x` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `player_decks` (
	`id` text PRIMARY KEY NOT NULL,
	`player_id` text NOT NULL,
	`name` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `players` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`win_count` integer DEFAULT 0 NOT NULL,
	`lose_count` integer DEFAULT 0 NOT NULL
);
