// POST /api/rules/preview called directly, on an app database in a temp folder (seeded rules, the three products of
// collection "xmas" checked once): 200 with the sample rows, 200 with the issues of a value that does not hold together,
// 400 for a unit that is not a profile or a bad body, 409 when the rules moved since the form opened, 403 cross-site.
// Nothing is ever stored: no draft, no job, no change set. Both answers parse with the schema the form reads them with.
import { describe, expect, it } from 'vitest';
import { POST as previewPost } from '@/app/api/rules/preview/route';
import { PreviewAnswer } from '@/components/features/rules-edit/preview/preview-api-client';
import { getDbHandle } from '@/lib/db/client';
import { ensureRulesOnce } from '@/lib/rules/app-rule-source';
import { checkCollection } from '@/lib/scan/check-collection';
import { seedWeb } from '../../helpers/builders';
import { BASE, body, ctx, json, setup } from '../rules-edit/rules-drafts-api-fixtures';
import { cardAt14 } from '../rules-edit/impact-fixtures';

const URL_PATH = '/api/rules/preview';
const CARD = cardAt14() as { unit: string; value: Record<string, unknown> };

async function seeded(): Promise<void> {
  setup();
  const h = getDbHandle();
  ensureRulesOnce(h, () => undefined);
  seedWeb(h);
  await checkCollection(h, 'xmas');
}
const post = (payload: unknown, headers: Record<string, string> = {}) => previewPost(json(URL_PATH, payload, headers), ctx());
const counts = () => getDbHandle().sqlite.prepare('select (select count(*) from rule_drafts) d, (select count(*) from jobs) j, (select count(*) from rule_change_sets) s').get();

describe('POST /api/rules/preview', () => {
  it('200: the rows of the sample (before and after per check item), how many were sampled and how many there are; nothing stored', async () => {
    await seeded();
    const before = counts();
    const res = await post({ unit: CARD.unit, value: CARD.value, baseVersion: 1 });
    expect(res.status).toBe(200);
    const out = (await res.json()) as { rows: { handle: string; title: string; item: string; before: { status: string }; after: { status: string } }[]; sampled: number; total: number; done: string[] };
    expect([out.sampled, out.total, out.rows.length, out.done]).toEqual([1, 1, 17, []]);
    expect(PreviewAnswer.safeParse(out).success).toBe(true); // the shape the form reads
    expect(out.rows[0]).toEqual({ handle: 'tree', title: 'Tree Pop-Up Card', item: 'price', before: expect.objectContaining({ status: 'PASS', reason: expect.any(String) }), after: expect.objectContaining({ status: 'MANUAL' }) });
    expect(counts()).toEqual(before);
  });

  it('200 {issues}: a value that does not hold together comes back as the issues the form shows, with their sentence keys', async () => {
    await seeded();
    const out = await body(await post({ unit: CARD.unit, value: { configuration: 'Lovepop Card' }, baseVersion: 1 }));
    expect(out).not.toHaveProperty('rows');
    expect(PreviewAnswer.safeParse(out).success).toBe(true);
    expect(out.issues).toEqual(expect.arrayContaining([expect.objectContaining({ severity: 'error', unit: CARD.unit, sentence: expect.objectContaining({ key: expect.any(String) }) })]));
  });

  it('400: a unit that is not a profile, a missing or null value, a missing version, an extra key, bad JSON; 415 not JSON', async () => {
    await seeded();
    for (const bad of [
      { unit: 'shared/thresholds', value: {}, baseVersion: 1 },
      { unit: 'catalog/PRICE-REF', value: {}, baseVersion: 1 },
      { unit: 'product-types/', value: CARD.value, baseVersion: 1 },
      { unit: CARD.unit, baseVersion: 1 },
      { unit: CARD.unit, value: null, baseVersion: 1 },
      { unit: CARD.unit, value: CARD.value },
      { unit: CARD.unit, value: CARD.value, baseVersion: 1, check: true },
    ]) expect((await post(bad)).status, JSON.stringify(bad).slice(0, 60)).toBe(400);
    const notJson = new Request(new URL(URL_PATH, BASE), { method: 'POST', body: '{nope', headers: { 'content-type': 'application/json' } });
    expect((await previewPost(notJson, ctx())).status).toBe(400);
    const form = new Request(new URL(URL_PATH, BASE), { method: 'POST', body: 'a=b', headers: { 'content-type': 'application/x-www-form-urlencoded' } });
    expect((await previewPost(form, ctx())).status).toBe(415);
  });

  it('409 RULES_VERSION_CONFLICT when the rules moved since the form opened (the form says: reload)', async () => {
    await seeded();
    const res = await post({ unit: CARD.unit, value: CARD.value, baseVersion: 0 });
    expect(res.status).toBe(409);
    expect(await body(res)).toMatchObject({ code: 'RULES_VERSION_CONFLICT' });
  });

  it('403 for a cross-site Origin or a foreign Host', async () => {
    await seeded();
    expect((await post({ unit: CARD.unit, value: CARD.value, baseVersion: 1 }, { origin: 'https://evil.example' })).status).toBe(403);
    const rebinding = new Request(`http://attacker.example:3000${URL_PATH}`, { method: 'POST' });
    expect((await previewPost(rebinding, ctx())).status).toBe(403);
  });
});
