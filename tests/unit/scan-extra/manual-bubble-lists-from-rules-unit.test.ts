// The catalog job's manual bubble lists come from the rule unit shared/collection-children only (phase 06): the retired
// PDP_COLLECTION_CHILDREN_FILE is ignored, and a blocked unit stops the home-page refresh BEFORE the on-site marks are
// rewritten (no half-applied refresh).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RuleUnitError } from '@/lib/rules/rule-unit-error';
import { setDefaultRuleSourceForTests } from '@/lib/rules/sources/default-rule-source';
import { applyManualChildren } from '@/lib/scan/bubbles';
import { refreshSiteLinks } from '@/lib/scan/site-links';
import { withSharedSource } from '../../fixtures/rules-standard/broken-unit';
import { all, exec, openMemoryDb } from '../../helpers/memory-db';
import { importedRuleSource } from '../../helpers/use-imported-rule-source';

afterEach(() => {
  vi.unstubAllEnvs();
  setDefaultRuleSourceForTests(importedRuleSource);
});

const home = (html: string) => ({ client: { getText: async () => html } });

describe('manual bubble lists', () => {
  it('a set PDP_COLLECTION_CHILDREN_FILE is ignored: the lists are the rule unit (empty in the test source)', () => {
    vi.stubEnv('PDP_COLLECTION_CHILDREN_FILE', 'config/collection_children.yaml'); // the real list, 2 parents
    const h = openMemoryDb();
    expect(applyManualChildren(h)).toBe(0);
    expect(all(h, 'SELECT * FROM collection_children')).toEqual([]);
  });

  it('a blocked unit (a bubble twice under one parent) stops the refresh before the on-site marks change', async () => {
    const source = withSharedSource('collection-children', { parents: [{ parent: 'christmas', children: [{ handle: 'funny' }, { handle: 'Funny' }] }] });
    setDefaultRuleSourceForTests(() => source);
    const h = openMemoryDb();
    exec(h, "INSERT INTO collections(handle, title, on_site) VALUES ('old', 'Old', 1), ('christmas', 'Christmas', 0)");
    await expect(refreshSiteLinks(h, home('<a href="/collections/christmas">X</a>'))).rejects.toThrow(RuleUnitError);
    expect(all(h, 'SELECT handle, on_site FROM collections ORDER BY handle')).toEqual([{ handle: 'christmas', on_site: 0 }, { handle: 'old', on_site: 1 }]);
    expect(all(h, "SELECT key FROM meta WHERE key LIKE 'site_links%'")).toEqual([]);
  });
});
