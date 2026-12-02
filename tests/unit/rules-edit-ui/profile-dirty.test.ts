// "Unsaved" and the reminder that a decision is the previous one (plan 261202-0025 phase 05).
import { describe, expect, it } from 'vitest';
import { changedHints, isDirty } from '@/components/features/rules-edit/profile/profile-dirty';

const decision = { decided_by: 'Vi', source: 'chat' };
const base = { configuration: 'A', group: 'card', audited: true, price: { method: 'fixed', prices: { license: 1 }, decision }, name: { rule: 'pass_all' } };

describe('isDirty', () => {
  it('is the structural difference: key order and an absent key do not count', () => {
    expect(isDirty({ ...base }, base)).toBe(false);
    expect(isDirty({ name: base.name, price: base.price, audited: true, group: 'card', configuration: 'A' }, base)).toBe(false);
    expect(isDirty({ ...base, group: 'floral' }, base)).toBe(true);
  });
});

describe('changedHints', () => {
  it('a part that changed with its decision as it was: the reminder; nothing changed or the decision changed too: none', () => {
    const none = { profile: false, price: false, name: false, description: false };
    expect(changedHints(base, base)).toEqual(none);
    expect(changedHints({ ...base, price: { ...base.price, prices: { license: 2 } } }, base)).toEqual({ ...none, price: true });
    expect(changedHints({ ...base, price: { method: 'fixed', prices: { license: 2 }, decision: { ...decision, source: 'now' } } }, base)).toEqual(none);
    expect(changedHints({ ...base, name: { patterns: ['{name}'] } }, base)).toEqual({ ...none, name: true });
  });

  it('the profile\'s decision is about its plain fields, not about the price', () => {
    const withTop = { ...base, decision };
    expect(changedHints({ ...withTop, group: 'floral' }, withTop).profile).toBe(true);
    expect(changedHints({ ...withTop, price: { method: 'fixed', prices: {} } }, withTop).profile).toBe(false);
  });
});
