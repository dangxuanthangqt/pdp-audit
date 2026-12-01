// The 8 shared parameter units (`shared/<name>`, one `rule_shared` row each in phase 03).
// Old maps keyed by free text become ordered lists with a natural key (trademarks, recipients, occasions, parents,
// columns): their order is visible to the checks (keyword regexes, bubble order, trademark reason text) and the history
// records a reorder, and a key may hold any character (`Dr. Who`). Word lists take a string or {value, decision}.
// Optional keys mirror the old files: an absent key compiles to an absent key.

import { z } from 'zod';
import { MANUAL, NO_REFERENCE } from '@/lib/checks/model';
import { Decision, TextItem } from '../decision-schema';
import { MapKey } from './schemas-map-key';

/** Fixed order everywhere (database rows, export file, `StandardRuleData.shared`). */
export const SHARED_UNIT_NAMES = [
  'thresholds',
  'title-keywords',
  'naming',
  'spelling',
  'recipients',
  'odoo-columns',
  'seasons',
  'collection-children',
] as const;

const decision = Decision.optional();
const words = z.array(TextItem);

/** old settings.yaml + description_rules `min_paragraph_words`. */
const Thresholds = z.strictObject({
  /** Old SKU = numeric part <= this. */
  old_sku_max: z.number().int().optional(),
  /** Wreaths: CP number >= this = new wreath price. */
  wreath_new_min: z.number().int().optional(),
  /** D1: words a description paragraph needs. */
  min_paragraph_words: z.number().int().positive().optional(),
  decision,
});

/** old retail_prices `title_edge_cases`: title keywords that make a product an edge case in any configuration. */
const TitleKeywords = z.strictObject({
  title_edge_cases: z
    .array(z.strictObject({ keyword: z.string().min(1), status: z.enum([MANUAL, NO_REFERENCE]).optional(), reason: z.string().min(1), decision }))
    .optional(),
  decision,
});

/** old naming_rules top level. `pattern_sets` replace the YAML anchors (&sentiment, &pack, &bundle), looked up by name. */
const Naming = z.strictObject({
  pattern_sets: z.record(MapKey, z.strictObject({ patterns: z.array(z.string().min(1)).min(1), decision })).optional(),
  /** Brand word → the form it must take, with its symbol ("Paperpop" → "Paperpop®"). Natural key: `word`. */
  trademarks: z.array(z.strictObject({ word: z.string().min(1), form: z.string().min(1), decision })).optional(),
  capitalization_whitelist: words.optional(),
  decision,
});

/** The two spell-check lists stay separate: merging them would change check N5. */
const Spelling = z.strictObject({
  /** old naming_rules `spellcheck_whitelist`. */
  brand_words: words.optional(),
  /** old description_rules `spell_whitelist`. */
  description_words: words.optional(),
  decision,
});

/** old recipient_aliases.yaml. `words: null` is kept as the old schema allows it. */
const Recipients = z.strictObject({
  language_prefixes: words.optional(),
  /** Odoo x_taxonomy_recipient (free text) → words accepted after "Sentiment Set for …". Natural key: `recipient`. */
  recipients: z.array(z.strictObject({ recipient: z.string().min(1), words: words.nullable(), decision })).optional(),
  decision,
});

/** old odoo_columns.yaml. `notes` keeps the prose `resolution` section, which the app never read (not compiled). */
const OdooColumns = z.strictObject({
  columns: z.array(z.strictObject({ field: z.string(), header: z.string().min(1), note: z.string().optional(), decision })),
  notes: z.array(z.string()).optional(),
  decision,
});

const Occasion = z.strictObject({
  /** Exact Odoo x_taxonomy_occasion value (curly apostrophes as in Odoo). */
  occasion: z.string(),
  google: words.optional(),
  hebcal: words.optional(),
  nager_sg: words.optional(),
  fixed: z.string().optional(),
  range: z.tuple([z.string(), z.string()]).optional(),
  rule: z.string().optional(),
  keywords: words.optional(),
  /** `null` and absent are different in the old file; both are kept. */
  exclude_keywords: words.nullable().optional(),
  decision,
});

/** old seasons.yaml; `occasions` in file order (it decides the season results). */
const Seasons = z.strictObject({
  lookahead_days: z.number().int().positive().optional(),
  membership_max_age_hours: z.number().positive().optional(),
  calendar_max_age_days: z.number().positive().optional(),
  occasions: z.array(Occasion),
  excluded: words.optional(),
  decision,
});

/** old collection_children.yaml: parent handle → bubbles in page order (`children: null` kept). */
const CollectionChildren = z.strictObject({
  parents: z.array(
    z.strictObject({
      parent: z.string(),
      children: z.array(z.strictObject({ handle: z.string().min(1), label: z.string().nullable().optional(), decision })).nullable(),
      decision,
    }),
  ),
  decision,
});

export const SHARED_UNIT_SCHEMAS = {
  thresholds: Thresholds,
  'title-keywords': TitleKeywords,
  naming: Naming,
  spelling: Spelling,
  recipients: Recipients,
  'odoo-columns': OdooColumns,
  seasons: Seasons,
  'collection-children': CollectionChildren,
} as const satisfies Record<SharedUnitName, z.ZodType>;

export type SharedUnitName = (typeof SHARED_UNIT_NAMES)[number];
export type SharedParams = { [N in SharedUnitName]: z.output<(typeof SHARED_UNIT_SCHEMAS)[N]> };
export type Thresholds = SharedParams['thresholds'];
export type NamingShared = SharedParams['naming'];
export type SpellingShared = SharedParams['spelling'];

export const isSharedUnitName = (name: string): name is SharedUnitName => (SHARED_UNIT_NAMES as readonly string[]).includes(name);
