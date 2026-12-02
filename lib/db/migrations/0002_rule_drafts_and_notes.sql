CREATE TABLE `rule_drafts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`created_at` text NOT NULL,
	`kind` text NOT NULL,
	`actor` text NOT NULL,
	`base_version` integer NOT NULL,
	`candidate_json` text NOT NULL,
	`file_name` text,
	`file_sha256` text,
	`undo_of_set_id` integer,
	`impact_job_id` integer,
	`impact_json` text,
	`status` text NOT NULL,
	`applied_change_set_id` integer,
	`before_units_json` text,
	`after_units_json` text,
	`ack_odoo_json` text
);
--> statement-breakpoint
CREATE TABLE `rule_catalog_notes` (
	`rule_id` text PRIMARY KEY NOT NULL,
	`note` text NOT NULL,
	`decision_json` text,
	`updated_at` text NOT NULL,
	`updated_by` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `odoo_known_values` ADD `ack_note` text;