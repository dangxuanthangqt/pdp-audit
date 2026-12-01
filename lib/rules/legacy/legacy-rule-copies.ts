// The 9 byte copies of the Python tool's rule and config YAML (sha256-pinned in tests/unit/rules/copied-files-sha256.json).
// Until the cutover they are only the importer's input (lib/rules/import: the fingerprint at startup, npm run rules:sync)
// and the read-only "Python source" view (the rules page, GET /api/rules?name=). No page, job or check reads them: the
// app runs on the rules in the database (lib/rules/load-all-rules.ts). Paths are relative to the project root.

export const LEGACY_RULE_COPIES = {
  retailPrices: 'rules/retail_prices.yaml',
  bundlePrices: 'rules/bundle_prices.yaml',
  namingRules: 'rules/naming_rules.yaml',
  descriptionRules: 'rules/description_rules.yaml',
  settings: 'config/settings.yaml',
  recipientAliases: 'config/recipient_aliases.yaml',
  odooColumns: 'config/odoo_columns.yaml',
  seasons: 'config/seasons.yaml',
  collectionChildren: 'config/collection_children.yaml',
} as const;

export type LegacyRuleCopyKey = keyof typeof LEGACY_RULE_COPIES;
