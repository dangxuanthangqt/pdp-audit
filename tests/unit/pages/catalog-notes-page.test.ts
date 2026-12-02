// @vitest-environment jsdom
// /rules/catalog with notes (plan 261202-0025 phase 07): a note written on a rule shows on its card beside (not in place of) the
// developer's decision, a rule without one says "No note yet", a note of a rule that left the catalog shows nowhere, and notes
// that cannot be read turn only that block into one line while the page still shows. Seed rules, throwaway data dir.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { screen, within } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RulesCatalogPage from '@/app/(pages)/rules/catalog/page';
import { loadRuleCatalog } from '@/components/features/rules-reports/load-rule-standard';
import { closeDb, getDbHandle } from '@/lib/db/client';
import { saveCatalogNote } from '@/lib/rules/catalog-notes/catalog-notes-store';
import { loadAllRules } from '@/lib/rules/load-all-rules';
import { renderPageUi, seriousViolations, setupVirtualViewport } from './render-helpers';

vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => h('img', { src, alt }) }));
vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));

setupVirtualViewport(1600);

let dataDir = '';
const savedEnv = { ...process.env };
beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-catalog-notes-page-'));
  process.env.PDP_DATA_DIR = dataDir;
});
afterEach(() => {
  closeDb();
  fs.rmSync(dataDir, { recursive: true, force: true });
  process.env = { ...savedEnv };
});

const RULE = 'PRICE-REF-PACK';
const write = (ruleId: string, note: string, decision?: { decided_by: string; source: string }) =>
  saveCatalogNote(getDbHandle(), ruleId, { note, ...(decision && { decision }) }, { at: '2026-12-02T09:30:00', by: 'Vi' });
const card = () => document.getElementById(RULE)!;

describe('the catalog page with notes', () => {
  it('a card with a note shows it, its decision and who/when; the developer\'s decision stays; the other cards say "No note yet"; axe 0', async () => {
    write(RULE, 'check with Vi\nbefore changing', { decided_by: 'Vi', source: 'chat' });
    const view = renderPageUi(h('div', null, await RulesCatalogPage()));
    const mine = within(card());
    expect(mine.getByText((_, el) => el?.tagName === 'P' && el.textContent === 'check with Vi\nbefore changing')).toBeTruthy();
    expect(mine.getByText('Cập nhật 2026-12-02 bởi Vi')).toBeTruthy();
    expect(mine.getByRole('button', { name: `Sửa ghi chú ${RULE}` })).toBeTruthy();
    expect(mine.getAllByText(/^Quyết định: /).length).toBe(2); // the developer's (from the catalog file) and the note's own
    const total = loadAllRules().model.catalog.length;
    expect(screen.getAllByText('Chưa có ghi chú.')).toHaveLength(total - 1);
    expect(screen.getAllByRole('button', { name: /^Thêm ghi chú / })).toHaveLength(total - 1);
    expect(await seriousViolations(view.container)).toEqual([]);
  }, 60_000);

  it('a note whose rule is not in the catalog is shown nowhere', async () => {
    write('PRICE-GONE', 'orphan');
    renderPageUi(h('div', null, await RulesCatalogPage()));
    expect(document.body.textContent).not.toContain('orphan');
    expect(screen.getAllByText('Chưa có ghi chú.')).toHaveLength(loadAllRules().model.catalog.length);
  }, 60_000);
});

describe('loadRuleCatalog', () => {
  it('gives each rule its note, who "me" is and today; notes that cannot be read are flagged, not thrown', async () => {
    write(RULE, 'mine');
    const loaded = await loadRuleCatalog();
    if (loaded.state !== 'ok') throw new Error('not ok');
    const rules = loaded.data.areas.flatMap((a) => a.rules);
    expect(rules.find((r) => r.id === RULE)?.note).toMatchObject({ note: 'mine', updatedBy: 'Vi', decision: null });
    expect(rules.filter((r) => r.note !== null)).toHaveLength(1);
    expect(loaded.data).toMatchObject({ notesUnreadable: false, today: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
    expect(loaded.data.actor).not.toBe('');

    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken = await loadRuleCatalog({ handle: () => { throw new Error('table gone'); }, rules: () => loadAllRules() });
    if (broken.state !== 'ok') throw new Error('the page must still load');
    // Not silent: the server log says what failed.
    expect(logged).toHaveBeenCalledWith('[catalog-notes] read failed:', expect.objectContaining({ message: 'table gone' }));
    logged.mockRestore();
    expect(broken.data.notesUnreadable).toBe(true);
    expect(broken.data.areas.flatMap((a) => a.rules).every((r) => r.note === null)).toBe(true);
  }, 60_000);

  it('unreadable notes: every card says so in place of its note and has no button; the rest of the card is there', async () => {
    const loaded = await loadRuleCatalog({ handle: () => { throw new Error('table gone'); }, rules: () => loadAllRules() });
    if (loaded.state !== 'ok') throw new Error('not ok');
    const { areas, actor, today } = loaded.data;
    const { RuleCatalogRuleCard } = await import('@/components/features/rules-reports/rule-catalog-rule-card');
    renderPageUi(h(RuleCatalogRuleCard, { rule: areas.flatMap((a) => a.rules)[0]!, notesUnreadable: true, actor, today }));
    expect(screen.getByText('Không đọc được ghi chú.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /ghi chú/ })).toBeNull();
    expect(screen.getByText('Kết quả')).toBeTruthy();
  }, 60_000);
});
