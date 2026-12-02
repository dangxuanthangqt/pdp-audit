import type { FieldInfo } from '../profile/profile-field-info';

/** Odoo's record fields: the ones the load cannot do without (from the validator's own list) and all of them (what "Add column" offers). */
export interface OdooFields {
  required: readonly string[];
  all: readonly string[];
}

/** What the form of one shared setting gets: its state, a way to change part of it, the schema's fields and the Odoo field lists. */
export interface UnitFormProps<F> {
  form: F;
  onChange: (patch: Partial<F>) => void;
  info: readonly FieldInfo[];
  odoo: OdooFields;
}
