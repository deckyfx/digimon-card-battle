CREATE TABLE `deck_cards` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`deck_id` text NOT NULL,
	`card_id` text NOT NULL,
	`position` integer NOT NULL,
	FOREIGN KEY (`deck_id`) REFERENCES `player_decks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `master_cards` (
	`number` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`name` text NOT NULL,
	`level` text DEFAULT '' NOT NULL,
	`specialty` text DEFAULT '' NOT NULL,
	`hp` integer DEFAULT 0 NOT NULL,
	`dpr` integer DEFAULT 0 NOT NULL,
	`dpb` integer DEFAULT 0 NOT NULL,
	`c_attack` text DEFAULT '' NOT NULL,
	`c_pow` integer DEFAULT 0 NOT NULL,
	`t_attack` text DEFAULT '' NOT NULL,
	`t_pow` integer DEFAULT 0 NOT NULL,
	`x_attack` text DEFAULT '' NOT NULL,
	`x_pow` integer DEFAULT 0 NOT NULL,
	`x_effect` text DEFAULT '' NOT NULL,
	`x_effect_speed` integer DEFAULT 0 NOT NULL,
	`x_effect_script` text DEFAULT '' NOT NULL,
	`x_effect_is_jamming` integer DEFAULT false NOT NULL,
	`x_effect_changes_attack` integer DEFAULT false NOT NULL,
	`support` text DEFAULT '' NOT NULL,
	`support_speed` integer DEFAULT 0 NOT NULL,
	`support_script` text DEFAULT '' NOT NULL,
	`support_effect_is_jamming` integer DEFAULT false NOT NULL,
	`support_effect_changes_attack` integer DEFAULT false NOT NULL,
	`is_partner` integer DEFAULT false NOT NULL,
	`img_src` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `player_cards` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`player_id` text NOT NULL,
	`card_id` text NOT NULL,
	`num_owned` integer DEFAULT 1 NOT NULL,
	`win_count` integer DEFAULT 0 NOT NULL,
	`lose_count` integer DEFAULT 0 NOT NULL,
	`acquired_date` integer DEFAULT (unixepoch()) NOT NULL,
	`highest_hp` integer DEFAULT 0 NOT NULL,
	`highest_c` integer DEFAULT 0 NOT NULL,
	`highest_t` integer DEFAULT 0 NOT NULL,
	`highest_x` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`card_id`) REFERENCES `master_cards`(`number`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `player_decks` (
	`id` text PRIMARY KEY NOT NULL,
	`player_id` text NOT NULL,
	`name` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`win_count` integer DEFAULT 0 NOT NULL,
	`lose_count` integer DEFAULT 0 NOT NULL,
	`sort_mode` text DEFAULT 'id' NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `player_partners` (
	`id` text PRIMARY KEY NOT NULL,
	`player_id` text NOT NULL,
	`card_id` text NOT NULL,
	`slot_index` integer NOT NULL,
	`obtained_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`level` integer DEFAULT 1 NOT NULL,
	`exp` integer DEFAULT 0 NOT NULL,
	`hp` integer NOT NULL,
	`dpr` integer NOT NULL,
	`dpb` integer NOT NULL,
	`c_pow` integer NOT NULL,
	`t_pow` integer NOT NULL,
	`x_pow` integer NOT NULL,
	`x_effect` text DEFAULT '' NOT NULL,
	`x_effect_speed` integer DEFAULT 0 NOT NULL,
	`support` text DEFAULT '' NOT NULL,
	`support_speed` integer DEFAULT 0 NOT NULL,
	`active_armor_id` text,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `players` ADD `display_name` text NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `is_admin` integer DEFAULT false NOT NULL;