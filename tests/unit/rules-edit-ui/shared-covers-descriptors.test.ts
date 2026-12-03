// @vitest-environment jsdom
// A field of the schema the form forgot would be a field nobody can edit and an error nobody can see. The schema's own descriptors
// (formFieldDescriptors(<unit>), from the file's JSON Schema) are the list: every path has a field in the form (`data-field` on its
// wrapper) for the real unit (the seed has a row of every list), or is named below with the reason. Add a field to a schema and
// this goes red until the form has a place for it.
import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formFieldDescriptors } from '@/lib/rules/edit/form-field-descriptors';
import { SHARED_UNIT_NAMES } from '@/lib/rules/standard/schemas-shared';
import { serve, showUnit } from './shared-editor-test-kit';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
afterEach(() => cleanup());

/** Paths with no field of their own, and why. An error at one of them lands on the field above. */
const NO_FIELD_OF_ITS_OWN: Record<string, string> = {};

/** A decision is kept in the data and not shown: no form has a box for it (plan 261202-2229 phase 05; decision-pass-through.test.ts pins that it comes back unchanged). */
const DECISION_PATH = /(^|\.)decision(\.|$)/;

describe('the form has a field for every path of the schema', () => {
  it.each(SHARED_UNIT_NAMES)('%s: the real unit shows a field for every path of its schema (also the lists inside rows)', (name) => {
    serve();
    const { container, unmount } = showUnit(name);
    const present = new Set([...container.querySelectorAll('[data-field]')].map((el) => el.getAttribute('data-field')!));
    unmount();
    const missing = formFieldDescriptors(name).map((d) => d.path).filter((p) => !present.has(p) && !(p in NO_FIELD_OF_ITS_OWN) && !DECISION_PATH.test(p));
    expect(missing).toEqual([]);
  });

  it('the decision paths this test leaves out are still in the schemas (else the exemption is stale)', () => {
    expect(SHARED_UNIT_NAMES.some((n) => formFieldDescriptors(n).some((d) => DECISION_PATH.test(d.path)))).toBe(true);
  });

  it('every exception is still a path of a schema (a stale reason is removed)', () => {
    const paths = new Set(SHARED_UNIT_NAMES.flatMap((n) => formFieldDescriptors(n).map((d) => d.path)));
    expect(Object.keys(NO_FIELD_OF_ITS_OWN).filter((p) => !paths.has(p))).toEqual([]);
  });
});
