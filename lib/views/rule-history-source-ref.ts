// The `source_ref` of a change set, read for people (plan 261202-0025 phase 08). The app writes three forms:
//   file:<name>;sha256:<64 hex>   a file import (the name has no `;`)
//   undo:<id>                     an undo of change set <id>
//   <64 hex>                      the original rules (sync, seed)
// anything else is returned as it is, so a form a later version adds still shows.

export type SourceRefView =
  | { kind: 'file'; name: string; hash: string }
  | { kind: 'undo'; of: number }
  | { kind: 'hash'; hash: string }
  | { kind: 'raw'; text: string };

/** How many characters of a sha256 are shown. */
export const SHORT_HASH = 12;

const FILE = /^file:(.+);sha256:([0-9a-f]{64})$/;
const UNDO = /^undo:([1-9]\d{0,8})$/;
const HASH = /^[0-9a-f]{64}$/;

/** null when there is no reference (a hand edit, an upgrade). */
export function readSourceRef(ref: string | null): SourceRefView | null {
  if (ref === null || ref === '') return null;
  const file = FILE.exec(ref);
  if (file) return { kind: 'file', name: file[1]!, hash: file[2]!.slice(0, SHORT_HASH) };
  const undo = UNDO.exec(ref);
  if (undo) return { kind: 'undo', of: Number(undo[1]) };
  if (HASH.test(ref)) return { kind: 'hash', hash: ref.slice(0, SHORT_HASH) };
  return { kind: 'raw', text: ref };
}
