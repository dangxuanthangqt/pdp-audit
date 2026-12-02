import type { GuidePart } from '../guide-screen-spec-types';

/** /guide/rules › Danh mục quy tắc (texts: messages/{vi,en}/guide-screen-rules.json under `catalog`). No table. */
export const RULES_CATALOG_GUIDE_PART: GuidePart = {
  id: 'catalog',
  messageKey: 'catalog',
  label: { key: 'rules.tabs.catalog' },
  sections: {
    blocks: [
      { id: 'catAreaRow', label: { key: 'rules.tabCount', values: { label: { key: 'rules.labels.catalogArea.price' }, shown: '19' } }, to: '/rules/catalog#area-price' },
      { id: 'catPreCheck', label: { key: 'rules.labels.catalogArea.pre-check' }, to: '/rules/catalog#area-pre-check' },
      { id: 'catCard', to: '/rules/catalog#area-price' },
      { id: 'catNote', label: { key: 'rulesOdooNotes.note.heading' } },
      { id: 'catIssues' },
    ],
    controls: [
      { id: 'catNoteEdit', label: { key: 'rulesOdooNotes.note.edit' } },
      { id: 'catStatus', label: { key: 'rules.labels.catalogStatus.active' } },
      { id: 'catOutcomes', label: { key: 'rules.catalog.outcomes' } },
      { id: 'catAppliesTo', label: { key: 'rules.catalog.appliesTo' }, to: '/rules#product-types' },
      { id: 'catParams', label: { key: 'rules.catalog.params' }, to: '/rules/shared#shared-thresholds--old_sku_max' },
      { id: 'catParamInvalid', label: { key: 'rules.labels.catalogParamInvalid' } },
    ],
    numbers: [{ id: 'catCounts', label: { key: 'rules.catalog.hint', values: { n: 19, shown: '19' } } }],
    states: [{ id: 'catEmptyArea' }],
  },
};
