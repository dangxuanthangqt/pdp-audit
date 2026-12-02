// Which products are left out of the audit (Python: `odoo and cfg in SKIP_CONFIGURATIONS` in every checker, and the
// skip in runner.build_peer_index / build_name_index). The list comes from the rules (lib/rules/skip-configurations.ts):
// callers pass the set they read once for the whole run.

import type { OdooProduct } from '@/lib/domain/odoo-product';

/** Python truthiness of the joined Odoo record: None and an empty dict are both falsy. */
export const hasOdoo = (odoo: OdooProduct | null | undefined): odoo is OdooProduct =>
  odoo !== null && odoo !== undefined && Object.keys(odoo).length > 0;

/** The record's Product Configuration, `odoo.get("product_configuration") if odoo else None`. */
export const configurationOf = (odoo: OdooProduct | null | undefined): string | null =>
  hasOdoo(odoo) ? (odoo.product_configuration ?? null) : null;

/** `o.get("product_configuration") in SKIP_CONFIGURATIONS` for a record that exists (index builders). */
export const isSkipConfiguration = (configuration: unknown, skip: ReadonlySet<string>): boolean =>
  typeof configuration === 'string' && skip.has(configuration);

/** `odoo and cfg in SKIP_CONFIGURATIONS`: the checkers return SKIPPED rows ("Not audited: …") for these. */
export const isAuditSkipped = (odoo: OdooProduct | null | undefined, skip: ReadonlySet<string>): boolean =>
  hasOdoo(odoo) && isSkipConfiguration(odoo.product_configuration, skip);
