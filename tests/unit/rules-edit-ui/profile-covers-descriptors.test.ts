// @vitest-environment jsdom
// A field of the schema the form forgot would be a field nobody can edit and an error nobody can see. The schema's own
// descriptors (formFieldDescriptors('product-type'), from the file's JSON Schema) are the list: every path has a field in the
// form (`data-field` on its wrapper) for a profile that has a row of everything, or is named below with the reason. Add a
// field to the schema and this goes red until the form has a place for it.
import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formFieldDescriptors } from '@/lib/rules/edit/form-field-descriptors';
import { INFO, profileOf, propsFor, serve, showEditor } from './profile-editor-test-kit';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
afterEach(() => cleanup());

/** Paths with no field of their own, and why. An error at one of them lands on the field above. */
const NO_FIELD_OF_ITS_OWN: Record<string, string> = {
  'name.rule': 'a single allowed value ("pass_all"): the name kind select "No name check" is the field',
};


/** A decision is kept in the data and not shown: no form has a box for it (plan 261202-2229 phase 05; decision-pass-through.test.ts pins that it comes back unchanged). */
const DECISION_PATH = /(^|\.)decision(\.|$)/;

/** One profile of each price method and each name kind that, together, have a row of every list. */
const PROFILES = ['Bouquet', 'Ornament Card', 'Wreaths', 'Nesting Card', 'Little Blooms', 'Gift Tag', 'Advent Calendar', 'Bouquet & Card Bundle', 'Bouquet & Sentiment Card', 'Assorted Pack', 'Not Applicable', 'Lovepop Card', 'Adventure Boxes'];

function fieldsOf(configuration: string): Set<string> {
  serve();
  const { container, unmount } = showEditor(propsFor(profileOf(configuration)));
  const found = new Set([...container.querySelectorAll('[data-field]')].map((el) => el.getAttribute('data-field')!));
  unmount();
  return found;
}

describe('the form has a field for every path of the schema', () => {
  it('real profiles of every method and name kind, rows of every list', () => {
    const present = new Set<string>();
    for (const name of PROFILES) for (const f of fieldsOf(name)) present.add(f);
    const missing = formFieldDescriptors('product-type').map((d) => d.path).filter((p) => !present.has(p) && !(p in NO_FIELD_OF_ITS_OWN) && !DECISION_PATH.test(p));
    expect(missing).toEqual([]);
  });

  it('the decision paths this test leaves out are still in the schema (else the exemption is stale)', () => {
    expect(formFieldDescriptors('product-type').some((d) => DECISION_PATH.test(d.path))).toBe(true);
  });

  it('every exception is still a path of the schema (a stale reason is removed)', () => {
    const paths = new Set(formFieldDescriptors('product-type').map((d) => d.path));
    expect(Object.keys(NO_FIELD_OF_ITS_OWN).filter((p) => !paths.has(p))).toEqual([]);
  });

  it('the descriptors the form takes (required, allowed values) are what the schema lists', () => {
    expect(INFO.find((i) => i.path === 'group')?.enum).toEqual(['card', 'sentiment-set', 'floral', 'sized', 'pack-bundle', 'not-audited', 'ungrouped']);
    expect(INFO.find((i) => i.path === 'price.method')?.enum).toHaveLength(8);
    expect(INFO.find((i) => i.path === 'description.cover_inside')?.enum).toEqual(['auto', 'exempt', 'old_exempt', 'front', 'required']);
    expect(INFO.find((i) => i.path === 'configuration')?.required).toBe(true);
  });
});
