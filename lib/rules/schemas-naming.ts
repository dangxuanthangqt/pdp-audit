// Schemas for rules/naming_rules.yaml and config/recipient_aliases.yaml (docs/business-rules/NAMING_RULES.md).

import { z } from 'zod';

export const NamingConfiguration = z.strictObject({
  /** Accepted title templates: {name}, {n}, {recipient}, [optional]. A title passes if it matches any. */
  patterns: z.array(z.string().min(1)).min(1).optional(),
  /** pass_all = no name rule (always PASS); skip = configuration not audited. */
  rule: z.enum(['pass_all', 'skip']).optional(),
  note: z.string().optional(),
});

export const NamingRulesFile = z.strictObject({
  configurations: z.record(z.string(), NamingConfiguration),
  /** word -> the form with its symbol, e.g. "Paperpop" -> "Paperpop®". */
  trademarks: z.record(z.string(), z.string()).optional(),
  spellcheck_whitelist: z.array(z.string()).optional(),
  capitalization_whitelist: z.array(z.string()).optional(),
});

/** Python reads it as `load_yaml(...) or {}`: an empty file means no aliases. */
export const RecipientAliasesFile = z.preprocess(
  (v) => v ?? {},
  z.strictObject({
    language_prefixes: z.array(z.string()).optional(),
    /** Odoo x_taxonomy_recipient -> words accepted after "Sentiment Set for …". */
    recipients: z.record(z.string(), z.array(z.string()).nullable()).optional(),
  }),
);

export type NamingConfiguration = z.output<typeof NamingConfiguration>;
export type NamingRulesFile = z.output<typeof NamingRulesFile>;
export type RecipientAliasesFile = z.output<typeof RecipientAliasesFile>;
