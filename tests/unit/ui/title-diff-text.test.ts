// @vitest-environment jsdom
import { createElement as h } from 'react';
import { describe, expect, it } from 'vitest';
import { checkTitleDiff, hasCheckDetails } from '@/components/features/listing/check-details';
import { CheckSiteCell } from '@/components/features/listing/check-row-cells';
import { TitleDiffText } from '@/components/features/listing/title-diff-text';
import { charDiff } from '@/lib/checks/naming/duplicate-odoo-name';
import type { ProductRow } from '@/lib/views/types';
import { renderUi, seriousViolations } from './helpers';

// Real shape: the name_odoo check stores charDiff(odoo, site) in detail.diff (audit.db sample, case-only difference).
const ODOO = 'Cheerful Christmas Box Set (Assorted 12-pack): Paperpop® Card';
const SITE = 'Cheerful Christmas Box Set (Assorted 12-Pack): Paperpop® Card';
const row = (detail: Record<string, unknown>) => ({ site_value: SITE, rule_text: `Odoo: '${ODOO}'`, basis: [], detail }) as unknown as ProductRow;

describe('TitleDiffText', () => {
  it('marks only the differing character on each side and keeps the full title readable', async () => {
    const ops = charDiff(ODOO, SITE);
    const site = renderUi(h(TitleDiffText, { ops, side: 'site' })).container;
    expect(site.textContent).toBe(SITE);
    expect([...site.querySelectorAll('del')].map((e) => e.textContent)).toEqual(['P']);
    const odoo = renderUi(h(TitleDiffText, { ops, side: 'odoo' })).container;
    expect(odoo.textContent).toBe(ODOO);
    expect([...odoo.querySelectorAll('ins')].map((e) => e.textContent)).toEqual(['p']);
    expect(await seriousViolations(site)).toEqual([]);
  });

  it('shows a labelled caret where the site is missing text Odoo has', () => {
    const ops = charDiff('Rose Pop-Up Card', 'Pop-Up Card');
    const { container } = renderUi(h(TitleDiffText, { ops, side: 'site' }));
    expect(container.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('thiếu “Rose ”');
  });
});

describe('site cell and details', () => {
  it('shows the diff in the "Trên site" cell instead of the plain value, and no longer repeats it under Chi tiết', () => {
    const r = row({ diff: charDiff(ODOO, SITE) });
    expect(renderUi(h(CheckSiteCell, { row: r })).container.querySelector('del')?.textContent).toBe('P');
    expect(hasCheckDetails(r)).toBe(false);
  });

  it('ignores a missing, malformed or all-equal diff', () => {
    expect(checkTitleDiff(row({}))).toBeNull();
    expect(checkTitleDiff(row({ diff: 'oops' }))).toBeNull();
    expect(checkTitleDiff(row({ diff: charDiff(SITE, SITE) }))).toBeNull();
    expect(renderUi(h(CheckSiteCell, { row: row({}) })).container.textContent).toBe(SITE);
  });
});
