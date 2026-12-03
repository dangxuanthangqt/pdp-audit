// The undo shortcut after a save (plan 261202-2229 phase 12): a link to the screen that already reviews an undo, with the
// reason box's first text in the query. No new route and no second way to write: the person still reviews and confirms.
import { describe, expect, it } from 'vitest';
import { undoHref } from '@/components/features/rules-reports/rule-links';

describe('undoHref', () => {
  it('without a reason it is the plain undo screen of the set', () => {
    expect(undoHref(7)).toBe('/rules/history/7/undo');
  });

  it('a reason goes in the query, escaped', () => {
    const href = undoHref(7, { reason: 'a & b=c #1' });
    expect(href.startsWith('/rules/history/7/undo?reason=')).toBe(true);
    expect(new URL(href, 'http://x').searchParams.get('reason')).toBe('a & b=c #1');
  });
});
