CREATE TABLE `sales` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`flavor` text NOT NULL,
	`ml` integer NOT NULL,
	`quantity` integer NOT NULL,
	`unit_price_cents` integer NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
