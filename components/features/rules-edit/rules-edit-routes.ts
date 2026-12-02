// Where the import screen and the files that feed it live. Plain module (no 'use client'): the /rules page, the import screen
// and the tests read it. (The draft API paths are in review/draft-api-client.ts.)

export const RULES_IMPORT_ROUTE = '/rules/import';
export const RULES_EXPORT_URL = '/api/rules/export';
export const RULES_SCHEMA_URL = '/api/rules/schema';

/** The edit page of one shared setting (`thresholds`, `odoo-columns`, …). */
export const sharedUnitEditHref = (name: string): string => `/rules/shared/${name}/edit`;
