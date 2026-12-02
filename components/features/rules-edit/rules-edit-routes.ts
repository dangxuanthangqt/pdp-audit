// Where the import screen and the files that feed it live. Plain module (no 'use client'): the /rules page, the import screen
// and the tests read it. (The draft API paths are in review/draft-api-client.ts.)

import type { RuleTarget } from '@/lib/rules/locate/resolve-rule-targets';

export const RULES_IMPORT_ROUTE = '/rules/import';
export const RULES_EXPORT_URL = '/api/rules/export';
export const RULES_SCHEMA_URL = '/api/rules/schema';
/** How to write a rules file: the guide page with the field tables, the example files and the common mistakes. */
export const RULE_FILE_GUIDE_ROUTE = '/guide/rule-file';

/** The edit page of one shared setting (`thresholds`, `odoo-columns`, …). */
export const sharedUnitEditHref = (name: string): string => `/rules/shared/${name}/edit`;

/** The add-profile page, optionally copying a profile (`from`, its code) and with a configuration filled in (the Odoo value flow). */
export function newProfileHref(opts: { from?: string; configuration?: string } = {}): string {
  const query = new URLSearchParams();
  if (opts.from) query.set('from', opts.from);
  if (opts.configuration) query.set('configuration', opts.configuration);
  const text = query.toString();
  return text ? `/rules/product-types/new?${text}` : '/rules/product-types/new';
}

/** The edit screen a result points at, open on the field the rule reads (`?field=` is the form's own field template, read by use-focus-field-from-url.ts). */
export function ruleTargetHref(target: RuleTarget): string {
  if (target.kind === 'new-profile') return newProfileHref({ configuration: target.configuration });
  const base = target.kind === 'profile' ? `/rules/product-types/${target.unit}/edit` : sharedUnitEditHref(target.unit);
  return `${base}?${new URLSearchParams({ field: target.field }).toString()}`;
}
