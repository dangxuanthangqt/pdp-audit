// No form shows a Decision box any more (plan 261202-2229 phase 05), so a decision must come back out of the form exactly as it
// went in, wherever the person edits next to it: nothing is lost, nothing is invented. A word of a word list is the one exception
// by design: a word typed over is another value, and a decision is about the value it came with.
import { describe, expect, it } from 'vitest';
import { tokenToForm } from '@/components/features/rules-edit/profile/form-primitives';
import { toForm, toValue } from '@/components/features/rules-edit/profile/profile-form-model';
import { wordsToForm, wordsToValue } from '@/components/features/rules-edit/shared-units/shared-form-parts';
import { emptyRecipient, recipientsToForm, recipientsToValue } from '@/components/features/rules-edit/shared-units/recipients-model';
import { SHARED_KITS } from '@/components/features/rules-edit/shared-units/shared-unit-kits';
import { sameRuleValue } from '@/lib/rules/history/rule-value-diff';
import { SHARED_UNIT_NAMES } from '@/lib/rules/standard/schemas-shared';
import { realModel } from '../rules/rule-tables-test-db';

/** How many `decision` objects a value holds, at any depth. */
const decisionsIn = (v: unknown): number =>
  Array.isArray(v) ? v.reduce<number>((n, x) => n + decisionsIn(x), 0)
    : v !== null && typeof v === 'object' ? Object.entries(v).reduce((n, [k, x]) => n + (k === 'decision' ? 1 : 0) + decisionsIn(x), 0)
      : 0;

const DECISION = { decided_by: 'Vi', decided_on: '2026-11-13', source: 'chat' };

describe('a decision comes back out of the form as it went in', () => {
  it.each(SHARED_UNIT_NAMES)('shared/%s of the seed: opened and read back unchanged, every decision still there', (name) => {
    const value = realModel().shared[name] as unknown;
    const { model } = SHARED_KITS[name];
    const back = model.toValue(model.toForm(value));
    expect(decisionsIn(back)).toBe(decisionsIn(value));
    expect(sameRuleValue(back, value)).toBe(true);
  });

  it('every product type of the seed: opened and read back unchanged, every decision still there', () => {
    for (const profile of realModel().productTypes) {
      const back = toValue(toForm(profile));
      expect([profile.configuration, decisionsIn(back)]).toEqual([profile.configuration, decisionsIn(profile)]);
    }
  });

  it('a price edited next to its decision: the new price goes out and the decision of the price, of the pair and of the profile stay', () => {
    const card = structuredClone(realModel().productTypes.find((p) => p.configuration === 'Lovepop Card')!);
    if (card.price?.method !== 'fixed') throw new Error('Lovepop Card is a fixed price');
    card.decision = DECISION;
    card.price.decision = { ...DECISION, source: 'price chat' };
    const form = toForm(card);
    form.price.fixed = { ...form.price.fixed, nonLicense: tokenToForm(99) };
    const sent = toValue(form) as { decision: unknown; price: { prices: { non_license: unknown }; decision: unknown } };
    expect(sent.price.prices.non_license).toBe(99);
    expect(sent.price.decision).toEqual({ ...DECISION, source: 'price chat' });
    expect(sent.decision).toEqual(DECISION);
  });

  it('a new row has no decision: nothing is made up for it', () => {
    const value = realModel().shared.recipients;
    const form = recipientsToForm(value);
    const sent = recipientsToValue({ ...form, recipients: [...form.recipients, { ...emptyRecipient('n1'), recipient: 'Cousin' }] }) as { recipients: { recipient: string }[] };
    expect(sent.recipients).toHaveLength((value.recipients?.length ?? 0) + 1);
    expect(decisionsIn(sent.recipients.at(-1))).toBe(0);
  });
});

describe('a word of a word list', () => {
  const list = [{ value: 'Spanish', decision: DECISION }, 'plain'];

  it('left as it is, it keeps its decision', () => {
    expect(wordsToValue(wordsToForm(list))).toEqual(list);
  });

  it('typed over, it goes out as a plain word: the decision was about the old word', () => {
    const form = wordsToForm(list);
    form.rows[0] = { ...form.rows[0]!, text: 'Spanish (Spain)' };
    expect(wordsToValue(form)).toEqual(['Spanish (Spain)', 'plain']);
  });

  it('typed over and back to the old word, it has its decision again', () => {
    const form = wordsToForm(list);
    form.rows[0] = { ...form.rows[0]!, text: 'Spanis' };
    form.rows[0] = { ...form.rows[0]!, text: 'Spanish' };
    expect(wordsToValue(form)).toEqual(list);
  });
});
