CREATE TABLE `collection_children` (
	`parent` text NOT NULL,
	`child` text NOT NULL,
	`position` integer NOT NULL,
	`label` text,
	`source` text NOT NULL,
	`refreshed_at` text,
	PRIMARY KEY(`parent`, `child`)
);
--> statement-breakpoint
CREATE TABLE `collection_products` (
	`collection` text NOT NULL,
	`sku` text NOT NULL,
	`position` integer NOT NULL,
	`source` text,
	PRIMARY KEY(`collection`, `sku`)
);
--> statement-breakpoint
CREATE INDEX `ix_collection_products_sku` ON `collection_products` (`sku`);--> statement-breakpoint
CREATE TABLE `collections` (
	`handle` text PRIMARY KEY NOT NULL,
	`title` text,
	`shopify_id` integer,
	`reported_count` integer,
	`product_count` integer,
	`constructor_id` text,
	`grid_count` integer,
	`shopify_count` integer,
	`grid_error` text,
	`on_site` integer,
	`listed_at` text,
	`members_refreshed_at` text,
	`last_scanned_at` text,
	`shopify_updated_at` text
);
--> statement-breakpoint
CREATE TABLE `products` (
	`sku` text PRIMARY KEY NOT NULL,
	`handle` text NOT NULL,
	`shopify_id` integer,
	`title` text,
	`price_cents` integer,
	`price` real,
	`compare_at_cents` integer,
	`compare_at_price` real,
	`available` integer,
	`variant_count` integer,
	`product_type` text,
	`tags` text,
	`description_html` text,
	`description_text` text,
	`cover_text` text,
	`inside_text` text,
	`front_text` text,
	`image_urls` text,
	`shopify_updated_at` text,
	`json_fetched_at` text,
	`last_seen_at` text,
	`flash_sale` integer,
	`flash_sale_metafield` text,
	`metafields` text,
	`personalize` integer,
	`html_fetched_at` text,
	`html_error` text,
	`fingerprint` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ux_products_handle` ON `products` (`handle`);--> statement-breakpoint
CREATE TABLE `odoo_imports` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`stored_path` text NOT NULL,
	`original_name` text,
	`export_date` text,
	`uploaded_at` text NOT NULL,
	`row_count` integer,
	`active_online_count` integer,
	`warnings` text,
	`status` text NOT NULL,
	`loaded_at` text,
	CONSTRAINT "ck_odoo_imports_status" CHECK("odoo_imports"."status" in ('valid', 'rejected'))
);
--> statement-breakpoint
CREATE TABLE `odoo_products` (
	`sku` text PRIMARY KEY NOT NULL,
	`configuration` text,
	`product_type` text,
	`active_online` integer,
	`data` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `check_results` (
	`sku` text NOT NULL,
	`check_item` text NOT NULL,
	`site_value` text,
	`rule_text` text,
	`status` text NOT NULL,
	`reason` text,
	`basis` text,
	`detail` text,
	`checked_at` text,
	PRIMARY KEY(`sku`, `check_item`)
);
--> statement-breakpoint
CREATE INDEX `ix_check_results_status` ON `check_results` (`status`);--> statement-breakpoint
CREATE TABLE `image_checks` (
	`sku` text PRIMARY KEY NOT NULL,
	`handle` text,
	`result` text,
	`fingerprint` text,
	`checked_at` text,
	`model_note` text,
	`prompt_version` text,
	`feedback` text
);
--> statement-breakpoint
CREATE TABLE `reviews` (
	`product_key` text NOT NULL,
	`check_item` text NOT NULL,
	`review_status` text,
	`note` text,
	`status_at_review` text,
	`rule_wrong` integer DEFAULT false NOT NULL,
	`reviewer` text,
	`updated_at` text,
	PRIMARY KEY(`product_key`, `check_item`)
);
--> statement-breakpoint
CREATE TABLE `signoffs` (
	`sku` text PRIMARY KEY NOT NULL,
	`done_at` text,
	`note` text,
	`fingerprint_hash` text,
	`snapshot` text,
	`reopened_at` text,
	`reopen_diff` text
);
--> statement-breakpoint
CREATE TABLE `jobs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`type` text NOT NULL,
	`status` text DEFAULT 'queued' NOT NULL,
	`payload` text,
	`progress_current` integer DEFAULT 0 NOT NULL,
	`progress_total` integer,
	`progress_message` text,
	`created_by` text,
	`created_at` text NOT NULL,
	`started_at` text,
	`heartbeat_at` text,
	`finished_at` text,
	`error` text,
	`result` text,
	CONSTRAINT "ck_jobs_status" CHECK("jobs"."status" in ('queued', 'running', 'done', 'failed'))
);
--> statement-breakpoint
CREATE INDEX `ix_jobs_status` ON `jobs` (`status`);--> statement-breakpoint
CREATE TABLE `holidays` (
	`occasion` text NOT NULL,
	`name` text NOT NULL,
	`year` integer NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text NOT NULL,
	`source` text NOT NULL,
	`fetched_at` text,
	PRIMARY KEY(`occasion`, `name`, `year`, `start_date`, `source`)
);
--> statement-breakpoint
CREATE TABLE `meta` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text
);
