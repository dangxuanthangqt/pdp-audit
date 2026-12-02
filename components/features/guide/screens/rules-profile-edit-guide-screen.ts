import type { GuidePart } from '../guide-screen-spec-types';

/**
 * /guide/rules › Sửa hồ sơ sản phẩm (texts: messages/{vi,en}/guide-screen-rules.json under `profileEdit`). The edit and add
 * pages of /rules/product-types. Names at the start of a row come from the screen's own texts (rulesProfileEdit).
 */
export const RULES_PROFILE_EDIT_GUIDE_PART: GuidePart = {
  id: 'profile-edit',
  messageKey: 'profileEdit',
  label: { key: 'rulesProfileEdit.page.editTitle' },
  sections: {
    blocks: [
      { id: 'peFlow' },
      { id: 'peEntry', to: '/rules' },
      { id: 'peGeneral', label: { key: 'rulesProfileEdit.section.general' } },
      { id: 'pePrice', label: { key: 'rulesProfileEdit.price.method' } },
      { id: 'pePair', label: { key: 'rulesProfileEdit.pair.kind' } },
      { id: 'peLists' },
      { id: 'peName', label: { key: 'rules.productTypes.detail.name' } },
      { id: 'peDecision', label: { key: 'rulesProfileEdit.decision.heading' } },
      { id: 'peReview', label: { key: 'rulesProfileEdit.review.open' } },
      { id: 'pePreview', label: { key: 'rulesPreview.title' } },
    ],
    controls: [
      { id: 'ctlEdit', label: { key: 'rulesProfileEdit.entry.edit' }, to: '/rules' },
      { id: 'ctlDuplicate', label: { key: 'rulesProfileEdit.entry.duplicate' }, to: '/rules' },
      { id: 'ctlAdd', label: { key: 'rulesProfileEdit.entry.add' }, to: '/rules/product-types/new' },
      { id: 'ctlBack', label: { key: 'rulesProfileEdit.review.back' } },
      { id: 'ctlDelete', label: { key: 'rulesProfileEdit.delete.action' } },
    ],
    numbers: [{ id: 'numSlug' }],
    states: [
      { id: 'peCheck' },
      { id: 'peConflict', label: { key: 'rulesProfileEdit.conflict.titleUnknown' } },
      { id: 'peTaken' },
      { id: 'peFromOdoo', label: { key: 'rulesProfileEdit.fromOdoo.title' } },
      { id: 'peRename', label: { key: 'rulesProfileEdit.rename.title' } },
      { id: 'peDone', label: { key: 'rulesProfileEdit.done.edit' }, to: '/rules/history' },
    ],
  },
};
