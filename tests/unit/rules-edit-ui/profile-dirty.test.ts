// "Unsaved" (plan 261202-0025 phase 05). The reminder that a decision is the previous one went with the decision boxes (plan 261202-2229 phase 05).
import { describe, expect, it } from 'vitest';
import { isDirty } from '@/components/features/rules-edit/profile/profile-dirty';

const decision = { decided_by: 'Vi', source: 'chat' };
const base = { configuration: 'A', group: 'card', audited: true, price: { method: 'fixed', prices: { license: 1 }, decision }, name: { rule: 'pass_all' } };

describe('isDirty', () => {
  it('is the structural difference: key order and an absent key do not count', () => {
    expect(isDirty({ ...base }, base)).toBe(false);
    expect(isDirty({ name: base.name, price: base.price, audited: true, group: 'card', configuration: 'A' }, base)).toBe(false);
    expect(isDirty({ ...base, group: 'floral' }, base)).toBe(true);
  });
});
