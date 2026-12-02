import type { GuidePart } from '../guide-screen-spec-types';

/** /guide/rules › Nhập tệp quy tắc (texts: messages/{vi,en}/guide-screen-rules.json under `import`). The four steps of /rules/import. */
export const RULES_IMPORT_GUIDE_PART: GuidePart = {
  id: 'import',
  messageKey: 'import',
  label: { key: 'rulesEdit.entry.import' },
  sections: {
    blocks: [
      { id: 'imFlow' },
      { id: 'imPicker', label: { key: 'rulesEdit.step.choose' }, to: '/rules/import' },
      { id: 'imErrors', label: { key: 'rulesEdit.step.check' } },
      { id: 'imDiff', label: { key: 'rulesEdit.step.review' } },
      { id: 'imImpact', label: { key: 'rulesEdit.impact.heading' } },
      { id: 'imConfirm', label: { key: 'rulesEdit.step.apply' } },
    ],
    columns: [
      {
        id: 'impactTable',
        title: { key: 'rulesEdit.impact.tableLabel' },
        items: [
          { id: 'colItem', label: { key: 'rulesEdit.impact.columns.item' } },
          { id: 'colFrom', label: { key: 'rulesEdit.impact.columns.from' } },
          { id: 'colTo', label: { key: 'rulesEdit.impact.columns.to' } },
          { id: 'colProducts', label: { key: 'rulesEdit.impact.columns.products' } },
        ],
      },
    ],
    controls: [{ id: 'ctlDiscard', label: { key: 'rulesEdit.diff.discard' } }],
    numbers: [{ id: 'numUnits' }, { id: 'numImpact' }],
    states: [
      { id: 'imNothing', label: { key: 'rulesEdit.state.nothing' } },
      { id: 'imStale', label: { key: 'rulesEdit.impact.stale.title' } },
      { id: 'imFailed', label: { key: 'rulesEdit.impact.failed.title' } },
      { id: 'imNotMeasured', label: { key: 'rulesEdit.impact.notMeasured.title' } },
      { id: 'imSlow', label: { key: 'rulesEdit.impact.slow.title' } },
      { id: 'imDone', label: { key: 'rulesEdit.done.title' }, to: '/rules/history' },
    ],
  },
};
