// Product Configurations that are not audited at all (Python `odoo_fields.SKIP_CONFIGURATIONS`, CLAUDE.md "Scope").
// Every check returns SKIPPED for them and they are left out of the peer-price and duplicate-title indexes.

export const SKIP_CONFIGURATIONS: ReadonlySet<string> = new Set([
  'Subscription Pack',
  'Service-Other',
  'Service-SAS',
  'Unassigned',
  'Other (Do Not Use)',
  'Not Applicable',
]);

export const isSkippedConfiguration = (configuration: string | null | undefined): boolean =>
  configuration != null && SKIP_CONFIGURATIONS.has(configuration);
