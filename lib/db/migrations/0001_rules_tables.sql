CREATE TABLE `rule_change_sets` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`at` text NOT NULL,
	`actor` text NOT NULL,
	`source` text NOT NULL,
	`reason` text,
	`source_ref` text
);
--> statement-breakpoint
CREATE TABLE `rule_changes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`change_set_id` integer NOT NULL,
	`unit` text NOT NULL,
	`path` text NOT NULL,
	`old_json` text,
	`new_json` text,
	`old_schema_version` integer,
	`new_schema_version` integer,
	`old_position` integer,
	`new_position` integer,
	FOREIGN KEY (`change_set_id`) REFERENCES `rule_change_sets`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `ix_rule_changes_change_set` ON `rule_changes` (`change_set_id`);--> statement-breakpoint
CREATE INDEX `ix_rule_changes_unit` ON `rule_changes` (`unit`);--> statement-breakpoint
CREATE TABLE `rule_product_types` (
	`configuration` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`grp` text NOT NULL,
	`audited` integer NOT NULL,
	`price_json` text,
	`name_json` text,
	`description_json` text,
	`notes_json` text,
	`decision_json` text,
	`schema_version` integer NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ux_rule_product_types_slug` ON `rule_product_types` (`slug`);--> statement-breakpoint
CREATE TABLE `rule_shared` (
	`name` text PRIMARY KEY NOT NULL,
	`value_json` text NOT NULL,
	`decision_json` text,
	`schema_version` integer NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `odoo_known_values` (
	`field` text NOT NULL,
	`value` text NOT NULL,
	`status` text NOT NULL,
	`first_seen_at` text NOT NULL,
	`last_seen_at` text NOT NULL,
	`first_seen_source` text,
	`last_seen_source` text,
	`product_count` integer NOT NULL,
	`acknowledged_at` text,
	`acknowledged_by` text,
	`ack_source` text,
	PRIMARY KEY(`field`, `value`)
);
