ALTER TABLE `sales` ADD `payment_method` text DEFAULT 'Não informado' NOT NULL;--> statement-breakpoint
ALTER TABLE `sales` ADD `due_date` text DEFAULT '' NOT NULL;