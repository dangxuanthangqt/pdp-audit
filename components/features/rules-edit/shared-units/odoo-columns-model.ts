// `shared/odoo-columns` as data: which Odoo export column feeds which field of a product record. The field is a name the code
// reads (`sku`, `record_id`); only the header is the Excel file's. The list is in the order the rules keep.

import type { SharedParams } from '@/lib/rules/standard/schemas-shared';
import { decisionToForm, emptyDecision, rowsOf, withDecision, type DecisionForm, type Row } from '../profile/form-primitives';
import type { RowIndex } from '../profile/issue-field-map';
import type { TextRow } from '../profile/price-form-model';
import { entry, listOut, presenceOf, textEntry, type Presence } from './shared-form-parts';

export interface OdooColumnRow extends Row {
  field: string;
  header: string;
  note: string;
  decision: DecisionForm;
}
export interface OdooColumnsForm {
  columns: OdooColumnRow[];
  notes: TextRow[];
  notesBase: Presence;
  decision: DecisionForm;
}

export const emptyOdooColumn = (rid: string, field: string): OdooColumnRow => ({ rid, field, header: '', note: '', decision: emptyDecision() });

export const odooColumnsToForm = (v: SharedParams['odoo-columns']): OdooColumnsForm => ({
  columns: rowsOf(v.columns, (c) => ({ field: c.field, header: c.header, note: c.note ?? '', decision: decisionToForm(c.decision) })),
  notes: rowsOf(v.notes, (text) => ({ text })),
  notesBase: presenceOf(v.notes),
  decision: decisionToForm(v.decision),
});

export const odooColumnsToValue = (f: OdooColumnsForm): Record<string, unknown> => ({
  // The header is trimmed: the loader compares it with the file's column after trimming, so one with spaces around it never matches.
  columns: f.columns.map((c) => ({ field: c.field, header: c.header.trim(), ...textEntry('note', c.note), ...withDecision(c.decision) })),
  ...entry('notes', listOut(f.notes, f.notesBase, (n) => n.text)),
  ...withDecision(f.decision),
});

export const odooColumnsRows = (f: OdooColumnsForm): RowIndex => ({ lists: { columns: f.columns.map((c) => c.rid), notes: f.notes.map((n) => n.rid) }, maps: {} });
