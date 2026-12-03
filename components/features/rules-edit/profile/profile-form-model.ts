// The product type form as data (plan 261202-0025 phase 05): `toForm` turns a profile into the state of the form,
// `toValue` turns the state back into the profile the server checks. Pure, and a round trip loses nothing: the 72 real
// profiles come back exactly (tests/unit/rules-edit-ui/profile-form-model.test.ts). What is not shown stays in the
// state: the price and name of a profile that is not audited, the other two name kinds, the other methods' fields.
// The form never decides what is valid: text goes out as typed (form-text-number.ts), the server answers with sentences.

import type { CoverInside, ProductType } from '@/lib/rules/standard/schemas-product-type';
import { decisionToForm, emptyDecision, rowsOf, withDecision, type DecisionForm } from './form-primitives';
import { emptyPrice, priceToForm, priceToValue, type PriceForm, type TextRow } from './price-form-model';

export type NameKind = 'none' | 'patterns' | 'pattern_set' | 'pass_all';
export interface NameForm {
  kind: NameKind;
  patterns: TextRow[];
  setName: string;
  note: string;
  decision: DecisionForm;
}
export interface ProfileForm {
  configuration: string;
  /** '' = not chosen yet (a new profile): the server says to choose. */
  group: string;
  audited: boolean;
  decision: DecisionForm;
  price: PriceForm;
  name: NameForm;
  description: { coverInside: CoverInside; decision: DecisionForm };
  notes: TextRow[];
}

const textRows = (list: readonly string[] | undefined): TextRow[] => rowsOf(list, (text) => ({ text }));

function nameToForm(name: ProductType['name']): NameForm {
  const f: NameForm = { kind: 'none', patterns: [], setName: '', note: name?.note ?? '', decision: decisionToForm(name?.decision) };
  if (name?.patterns) Object.assign(f, { kind: 'patterns', patterns: textRows(name.patterns) });
  else if (name?.pattern_set !== undefined) Object.assign(f, { kind: 'pattern_set', setName: name.pattern_set });
  else if (name?.rule) f.kind = 'pass_all';
  return f;
}

function nameToValue(f: NameForm): Record<string, unknown> | undefined {
  if (f.kind === 'none') return undefined;
  const own = f.kind === 'patterns' ? { patterns: f.patterns.map((p) => p.text) } : f.kind === 'pattern_set' ? { pattern_set: f.setName } : { rule: 'pass_all' };
  return { ...own, ...(f.note !== '' && { note: f.note }), ...withDecision(f.decision) };
}

export function toForm(value: ProductType): ProfileForm {
  return {
    configuration: value.configuration,
    group: value.group,
    audited: value.audited,
    decision: decisionToForm(value.decision),
    price: priceToForm(value.price),
    name: nameToForm(value.name),
    description: { coverInside: value.description?.cover_inside ?? 'auto', decision: decisionToForm(value.description?.decision) },
    notes: textRows(value.notes),
  };
}

/** A new profile: audited, no group, "one price" (the method 36 of 66 profiles with a price use), nothing else. */
export const blankForm = (): ProfileForm => ({
  configuration: '', group: '', audited: true, decision: emptyDecision(), price: { ...emptyPrice(), method: 'fixed' },
  name: { kind: 'none', patterns: [], setName: '', note: '', decision: emptyDecision() },
  description: { coverInside: 'auto', decision: emptyDecision() }, notes: [],
});

/** Cover/Inside is written when it is not "auto" or has a decision; "auto" alone is the same as no description. */
function descriptionValue(f: ProfileForm): { description?: Record<string, unknown> } {
  const decision = withDecision(f.description.decision);
  if (f.description.coverInside === 'auto' && !decision.decision) return {};
  return { description: { cover_inside: f.description.coverInside, ...decision } };
}

export function toValue(f: ProfileForm): Record<string, unknown> {
  const price = f.audited ? priceToValue(f.price) : undefined;
  const name = f.audited ? nameToValue(f.name) : undefined;
  return {
    configuration: f.configuration,
    group: f.group,
    audited: f.audited,
    ...(price && { price }),
    ...(name && { name }),
    ...descriptionValue(f),
    ...(f.notes.length && { notes: f.notes.map((n) => n.text) }),
    ...withDecision(f.decision),
  };
}
