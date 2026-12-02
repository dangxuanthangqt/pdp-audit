// Shared by the shared settings editor tests: a real seed unit as the starting value (the server stubbed at fetch with the profile
// kit's `serve`; the real routes are covered by shared-api-contract.test.ts). Not a test file.
import { createElement as h } from 'react';
import { SharedUnitEditor, type SharedUnitEditorProps } from '@/components/features/rules-edit/shared-units/shared-unit-editor';
import { ODOO_COMPONENT_FIELDS, ODOO_RECORD_FIELDS } from '@/lib/domain/odoo-product';
import { formFieldDescriptors } from '@/lib/rules/edit/form-field-descriptors';
import { readRulesSeed } from '@/lib/rules/import/rules-seed';
import type { SharedParams, SharedUnitName } from '@/lib/rules/standard/schemas-shared';
import { REQUIRED_ODOO_FIELDS } from '@/lib/rules/standard/validate-shared-units';
import { renderUi } from '../ui/helpers';

export { answer, calls, checks, issue, posts, reviews, sent, serve, stored, DONE } from './profile-editor-test-kit';

export const seedUnit = (name: SharedUnitName): unknown => {
  const read = readRulesSeed();
  if ('issues' in read) throw new Error('seed unreadable');
  return structuredClone((read.data.shared as SharedParams)[name]);
};

export const infoOf = (name: SharedUnitName) => formFieldDescriptors(name).map(({ path, required, enum: values }) => ({ path, required, ...(values && { enum: [...values] }) }));

export function propsOf(unit: SharedUnitName, over: Partial<SharedUnitEditorProps> = {}): SharedUnitEditorProps {
  return { unit, initialValue: seedUnit(unit), baseVersion: 3, info: infoOf(unit), odoo: { required: REQUIRED_ODOO_FIELDS, all: [...ODOO_RECORD_FIELDS, ...ODOO_COMPONENT_FIELDS] }, actor: 'dang', today: '2026-12-02', ...over };
}
export const showUnit = (unit: SharedUnitName, over: Partial<SharedUnitEditorProps> = {}) => renderUi(h(SharedUnitEditor, propsOf(unit, over)));
