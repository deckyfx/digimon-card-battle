ALTER TABLE `players` ADD `is_banned` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `players` ADD `banned_date` integer;--> statement-breakpoint
ALTER TABLE `players` ADD `banned_reason` text;--> statement-breakpoint
ALTER TABLE `players` ADD `banned_until` integer;