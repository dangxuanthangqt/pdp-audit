import type { GuidePart } from '../guide-screen-spec-types';

/**
 * /guide/rules › Sửa cấu hình chung (texts: messages/{vi,en}/guide-screen-rules.json under `sharedEdit`). The edit pages of the 8
 * groups of /rules/shared. Names at the start of a row come from the screen's own texts (rulesSharedEdit).
 */
export const RULES_SHARED_EDIT_GUIDE_PART: GuidePart = {
  id: 'shared-edit',
  messageKey: 'sharedEdit',
  label: { key: 'rulesSharedEdit.page.title' },
  sections: {
    blocks: [
      { id: 'seFlow' },
      { id: 'seEntry', to: '/rules/shared' },
      { id: 'seLists', label: { key: 'rulesProfileEdit.list.search' } },
      { id: 'seDecision', label: { key: 'rulesSharedEdit.section.decision' } },
      { id: 'seOdoo', label: { key: 'rules.labels.sharedUnit.odoo-columns' } },
      { id: 'seTry', label: { key: 'rulesTry.seasons.button' } },
      { id: 'seImpact' },
    ],
    controls: [{ id: 'ctlSharedEdit', label: { key: 'rulesSharedEdit.entry.edit' }, to: '/rules/shared' }],
    states: [
      { id: 'seOdooWarning', label: { key: 'rulesSharedEdit.odoo.warningTitle' } },
      { id: 'seConflict', label: { key: 'rulesProfileEdit.conflict.titleUnknown' } },
    ],
  },
};
