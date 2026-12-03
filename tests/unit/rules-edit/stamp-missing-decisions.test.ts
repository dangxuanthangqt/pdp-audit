// The forms have no Decision box (plan 261202-2229 phase 05), so a hand edit stamps a decision on what it touches and what has
// none: the entry it changed, the unit it changed, a new entry; never an entry it did not touch, never over a decision that
// is there. Then the whole path: apply a `ui` draft, read the stored value and the RULE_WITHOUT_DECISION issues back.
import { describe, expect, it } from 'vitest';
import { applyRuleDraft } from '@/lib/rules/edit/apply-rule-draft';
import { createRuleDraft } from '@/lib/rules/edit/create-rule-draft';
import { diffRuleModels } from '@/lib/rules/edit/rule-change-diff';
import { stampMissingDecisions } from '@/lib/rules/edit/stamp-missing-decisions';
import { validateWordListsAndDecisions } from '@/lib/rules/standard/validate-word-lists-and-decisions';
import { useTempDb } from '../db/helpers/temp-db';
import { deps, seededDb, storedModel } from './rule-drafts-fixtures';
import { entryOf, realFileJson, realModel } from './rules-edit-fixtures';

const DECISION = { decided_by: 'Vi', decided_on: '2026-12-03', source: 'Sửa trong app', note: 'đổi từ' };
type Recipients = NonNullable<ReturnType<typeof realModel>['shared']['recipients']['recipients']>;

/** The seed with the decision taken off the first three recipients (the way an entry written before the cutover has none). */
function withoutDecisions() {
  const base = realModel();
  for (const r of base.shared.recipients.recipients!.slice(0, 3)) delete (r as { decision?: unknown }).decision;
  return base;
}

describe('stampMissingDecisions', () => {
  it('stamps the entry that was edited, not the entries next to it, and not what is already decided', () => {
    const base = withoutDecisions();
    const next = structuredClone(base);
    const list = next.shared.recipients.recipients as Recipients;
    list[1]!.recipient = `${list[1]!.recipient} (edited)`;
    const out = stampMissingDecisions(next, diffRuleModels(base, next), DECISION);
    const got = out.shared.recipients.recipients as Recipients;
    expect(got[1]!.decision).toEqual(DECISION);
    expect(got[0]!.decision).toBeUndefined();
    expect(got[2]!.decision).toBeUndefined();
    expect(got[3]!.decision).toEqual(base.shared.recipients.recipients![3]!.decision);
    expect(next.shared.recipients.recipients![1]!.decision).toBeUndefined(); // a copy: the candidate is not touched
  });

  it('keeps the decision an edited entry already has', () => {
    const own = { decided_by: 'Lan', decided_on: '2026-11-01', source: 'chat' };
    const base = realModel();
    (base.shared.recipients.recipients as Recipients)[0]!.decision = own;
    const next = structuredClone(base);
    const list = next.shared.recipients.recipients as Recipients;
    list[0]!.recipient = `${list[0]!.recipient} (edited)`;
    const out = stampMissingDecisions(next, diffRuleModels(base, next), DECISION);
    expect((out.shared.recipients.recipients as Recipients)[0]!.decision).toEqual(own);
  });

  it('a new entry and an edit of the unit root both get one; units the edit did not change get none', () => {
    const base = withoutDecisions();
    delete (base.shared.recipients as { decision?: unknown }).decision;
    delete (base.shared.thresholds as { decision?: unknown }).decision;
    const next = structuredClone(base);
    (next.shared.recipients.recipients as Recipients).push({ recipient: 'Cousin', words: null } as Recipients[number]);
    const out = stampMissingDecisions(next, diffRuleModels(base, next), DECISION);
    expect((out.shared.recipients.recipients as Recipients).at(-1)!.decision).toEqual(DECISION);
    expect(out.shared.recipients.decision).toEqual(DECISION); // the new entry is a change below the unit
    expect(out.shared.thresholds.decision).toBeUndefined();
  });

  it('afterwards no RULE_WITHOUT_DECISION is left on what the edit touched', () => {
    const base = withoutDecisions();
    const next = structuredClone(base);
    (next.shared.recipients.recipients as Recipients)[0]!.recipient = 'Edited';
    const out = stampMissingDecisions(next, diffRuleModels(base, next), DECISION);
    const left = validateWordListsAndDecisions('shared/recipients', out.shared.recipients as never).map((i) => i.path);
    expect(left.some((p) => p.startsWith('recipients[recipient=Edited]'))).toBe(false);
    expect(left.length).toBeGreaterThan(0); // the two it did not touch are still without
  });
});

describe('applyRuleDraft stamps a hand edit and only a hand edit', () => {
  const temp = useTempDb();

  it('a ui draft: the edited unit records who confirmed, when and why', () => {
    const h = seededDb(temp);
    const card = entryOf(realFileJson(), 'product-types/lovepop-card');
    card.value.group = 'floral';
    delete card.value.decision;
    const made = createRuleDraft(h, { change: { kind: 'unit', unit: card.unit, value: card.value }, kind: 'ui', actor: 'Vi' }, deps);
    if (made.draftId === null) throw new Error('no draft was made');
    applyRuleDraft(h, made.draftId, 'Đổi nhóm', { ...deps, at: '2026-12-03T10:00:00' });
    const stored = storedModel(h).productTypes.find((p) => p.configuration === 'Lovepop Card')!;
    expect(stored.group).toBe('floral');
    expect(stored.decision).toEqual({ decided_by: 'Vi', decided_on: '2026-12-03', source: 'Sửa trong app', note: 'Đổi nhóm' });
  });
});
