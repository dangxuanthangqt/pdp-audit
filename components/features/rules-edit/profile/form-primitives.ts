// The small parts every box of the profile form is made of: a row id, a decision, a price token and a pair of prices
// (non-license / license). Pure; `toForm`/`toValue` of each part go one way and back without losing anything.

import type { Decision } from '@/lib/rules/decision-schema';
import type { AmountToken, PriceToken } from '@/lib/rules/standard/price-token';
import type { LicensePrices } from '@/lib/rules/standard/schemas-product-type-price';
import { numberText, readNumber } from './form-text-number';

/**
 * Stable id of a list row: React's key, the address of its errors, and `data-rid` for the focus lookup. It is not the row's natural
 * key (typing in a key box must not remount the row). Rows that come with the profile are numbered by position (`i0`, `i1`, …):
 * the server renders the form and the browser builds it again, and both must give the same ids (a module counter would not: the
 * server's runs on across requests, the browser's starts at 0). Rows the person adds are `n1`, `n2`, … (browser only).
 */
let added = 0;
/** A row the person adds; inside a list that sits in a row, `parent` is that row's id (`i2.n5`), so every id says which row it is under. */
export const newRid = (parent?: string): string => `${parent === undefined ? '' : `${parent}.`}n${++added}`;
export interface Row {
  rid: string;
}
/**
 * Make a row of every element of an optional list. A list inside the row of another list passes that row's id as `parent`:
 * its rows are `<parent>.<position>` (`i1.0`), because ids are numbered per list and the first word of two occasions must not
 * be given the same id (an error of one would show under the other). `make` gets the row's id for the lists inside it.
 */
export const rowsOf = <T, R>(list: readonly T[] | undefined, make: (item: T, rid: string) => R, parent?: string): (R & Row)[] =>
  (list ?? []).map((item, i) => {
    const rid = parent === undefined ? `i${i}` : `${parent}.${i}`;
    return { rid, ...make(item, rid) };
  });

export interface DecisionForm {
  by: string;
  on: string;
  source: string;
  note: string;
}
export const emptyDecision = (): DecisionForm => ({ by: '', on: '', source: '', note: '' });
export const decisionToForm = (d: Decision | undefined): DecisionForm => ({ by: d?.decided_by ?? '', on: d?.decided_on ?? '', source: d?.source ?? '', note: d?.note ?? '' });

/** All four empty → no decision. Otherwise the two required parts go out even when empty, so the server says which one is missing. */
export function decisionToValue(f: DecisionForm): Decision | undefined {
  if (![f.by, f.on, f.source, f.note].some((s) => s.trim() !== '')) return undefined;
  const [by, on, source, note] = [f.by.trim(), f.on.trim(), f.source.trim(), f.note.trim()];
  return { decided_by: by, ...(on && { decided_on: on }), source, ...(note && { note }) };
}
/** `{decision}` to spread into a value, or nothing. */
export const withDecision = (f: DecisionForm): { decision?: Decision } => {
  const decision = decisionToValue(f);
  return decision ? { decision } : {};
};

export type TokenKind = 'none' | 'number' | 'oldnew' | 'not-sold' | 'unknown';
export interface TokenForm {
  kind: TokenKind;
  amount: string;
  old: string;
  new: string;
}
export const emptyToken = (): TokenForm => ({ kind: 'none', amount: '', old: '', new: '' });

export function tokenToForm(token: PriceToken | AmountToken | undefined): TokenForm {
  if (token === undefined) return emptyToken();
  if (typeof token === 'number') return { ...emptyToken(), kind: 'number', amount: numberText(token) };
  if (typeof token === 'string') return { ...emptyToken(), kind: token };
  return { ...emptyToken(), kind: 'oldnew', old: numberText(token.old), new: numberText(token.new) };
}

export type TokenValue = number | string | { old: number | string; new: number | string };
/** "One price" with nothing typed goes out as '' (the server refuses it), never as "not declared". */
export function tokenToValue(f: TokenForm): TokenValue | undefined {
  switch (f.kind) {
    case 'none':
      return undefined;
    case 'number':
      return readNumber(f.amount);
    case 'oldnew':
      return { old: readNumber(f.old), new: readNumber(f.new) };
    default:
      return f.kind;
  }
}

/** `{non_license, license, decision}`: the two prices of a profile, and who decided them. */
export interface PairForm {
  nonLicense: TokenForm;
  license: TokenForm;
  decision: DecisionForm;
}
export const emptyPair = (): PairForm => ({ nonLicense: emptyToken(), license: emptyToken(), decision: emptyDecision() });
export const pairToForm = (p: LicensePrices | undefined): PairForm => ({ nonLicense: tokenToForm(p?.non_license), license: tokenToForm(p?.license), decision: decisionToForm(p?.decision) });

export function pairToValue(f: PairForm): Record<string, unknown> {
  const [nonLicense, license] = [tokenToValue(f.nonLicense), tokenToValue(f.license)];
  return { ...(nonLicense !== undefined && { non_license: nonLicense }), ...(license !== undefined && { license }), ...withDecision(f.decision) };
}
