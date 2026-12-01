// Part of the import fingerprint (rules-import-fingerprint.ts). Bump it BY HAND whenever the importer (lib/rules/import)
// or the shape of the standard model changes what an import produces: every app then imports the rules again at its
// next start, so the rules it runs are always the ones the tests ran ("running rules == tested rules").
export const IMPORTER_VERSION = 1;
