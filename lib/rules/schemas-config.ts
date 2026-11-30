// Schemas for config/settings.yaml, config/odoo_columns.yaml, config/seasons.yaml and
// config/collection_children.yaml. Semantic checks (date text such as "02-end", rule grammar) stay in the code
// that uses them, as in Python: a bad date makes one occasion undated instead of failing the whole file.

import { z } from 'zod';

export const SettingsFile = z.strictObject({
  /** Old SKU = numeric part <= this (Python default 5000). */
  old_sku_max: z.number().int().optional(),
  /** Wreaths: CP number >= this = new wreath price (Python default 5500 when absent). */
  wreath_new_min: z.number().int().optional(),
});

export const OdooColumnsFile = z.strictObject({
  /** logical field -> column header in the Odoo export. */
  columns: z.record(z.string(), z.string().min(1)),
  resolution: z.record(z.string(), z.string()).optional(),
});

export const OccasionConfig = z.strictObject({
  google: z.array(z.string()).optional(),
  hebcal: z.array(z.string()).optional(),
  nager_sg: z.array(z.string()).optional(),
  /** "MM-DD". */
  fixed: z.string().optional(),
  /** ["MM-DD", "MM-DD" | "MM-end"], may cross New Year. */
  range: z.tuple([z.string(), z.string()]).optional(),
  /** "<nth> <weekday> <month>", "easter", "sun after 1st mon sep". */
  rule: z.string().optional(),
  keywords: z.array(z.string()).optional(),
  exclude_keywords: z.array(z.string()).nullable().optional(),
});

export const SeasonsFile = z.strictObject({
  lookahead_days: z.number().int().positive().optional(),
  membership_max_age_hours: z.number().positive().optional(),
  calendar_max_age_days: z.number().positive().optional(),
  /** Exact Odoo x_taxonomy_occasion values (curly apostrophes) -> how to date and match them. */
  occasions: z.record(z.string(), OccasionConfig),
  excluded: z.array(z.string()).optional(),
});

export const ManualChild = z.strictObject({ handle: z.string().min(1), label: z.string().nullable().optional() });

/** parent handle -> bubbles in page order. Python: `load_yaml(path) or {}`. */
export const CollectionChildrenFile = z.preprocess(
  (v) => v ?? {},
  z.record(z.string(), z.array(ManualChild).nullable()),
);

export type SettingsFile = z.output<typeof SettingsFile>;
export type OdooColumnsFile = z.output<typeof OdooColumnsFile>;
export type OccasionConfig = z.output<typeof OccasionConfig>;
export type SeasonsFile = z.output<typeof SeasonsFile>;
export type ManualChild = z.output<typeof ManualChild>;
export type CollectionChildrenFile = z.output<typeof CollectionChildrenFile>;
