// The pre-write check reads the repo catalog; a problem there only changes warnings, so it never refuses a write, but
// it is logged instead of dropped (phase 05 review, suggestion 6).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { blockingIssuesBeforeWrite } from '@/lib/rules/import/validate-before-write';
import { baseData } from './validation-base-fixture';

vi.mock('@/lib/rules/sources/yaml/read-catalog-yaml', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/rules/sources/yaml/read-catalog-yaml')>();
  const broken = { severity: 'error', code: 'CATALOG_FILE_INVALID', unit: 'catalog-file/price.yaml', path: '', message: 'not YAML' } as const;
  return { ...real, readCatalogYaml: () => ({ ...real.readCatalogYaml(), issues: [broken] }) };
});

describe('blockingIssuesBeforeWrite with a broken catalog', () => {
  afterEach(() => vi.restoreAllMocks());

  it('logs the catalog problems and still validates the rules', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(blockingIssuesBeforeWrite(baseData())).toEqual([]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('catalog-file/price.yaml: not YAML'));
  });
});
