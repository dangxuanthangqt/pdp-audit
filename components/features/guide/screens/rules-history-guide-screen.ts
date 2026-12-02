import type { GuidePart } from '../guide-screen-spec-types';

/** /guide/rules › Lịch sử (texts: messages/{vi,en}/guide-screen-rules.json under `history`). */
export const RULES_HISTORY_GUIDE_PART: GuidePart = {
  id: 'history',
  messageKey: 'history',
  label: { key: 'rules.tabs.history' },
  sections: {
    blocks: [
      { id: 'hiIssues', label: { key: 'rules.history.issuesTitle' }, to: '/rules/history#rule-issues' },
      { id: 'hiOdoo', label: { key: 'odooValues.block.title' }, to: '/rules/history#unknown-odoo-values' },
      { id: 'hiSets', label: { key: 'rules.history.changeSets' }, to: '/rules/history#change-sets' },
    ],
    columns: [
      {
        id: 'odooValues',
        title: { key: 'odooValues.block.title' },
        items: [
          { id: 'colField', label: { key: 'odooValues.block.columns.field' } },
          { id: 'colValue', label: { key: 'odooValues.block.columns.value' } },
          { id: 'colProducts', label: { key: 'odooValues.block.columns.products' } },
          { id: 'colNote', label: { key: 'odooValues.block.columns.note' } },
          { id: 'colActions', label: { key: 'odooValues.block.columns.actions' } },
        ],
      },
      {
        id: 'changeSets',
        title: { key: 'rules.history.changeSets' },
        items: [
          { id: 'colId', label: { key: 'rules.history.columns.id' } },
          { id: 'colAt', label: { key: 'rules.history.columns.at' } },
          { id: 'colActor', label: { key: 'rules.history.columns.actor' } },
          { id: 'colSource', label: { key: 'rules.history.columns.source' } },
          { id: 'colReason', label: { key: 'rules.history.columns.reason' } },
          { id: 'colChangeCount', label: { key: 'rules.history.columns.changeCount' } },
          { id: 'colOpen', label: { key: 'rules.history.open' }, to: '/rules/history#change-sets' },
        ],
      },
    ],
    controls: [
      { id: 'ctlOdooSeen', label: { key: 'rulesOdooNotes.seen.button' } },
      { id: 'ctlOdooCreate', label: { key: 'rulesOdooNotes.create.button' } },
      { id: 'ctlOdooShared', label: { key: 'rulesOdooNotes.shared.recipient' } },
      { id: 'ctlUnit', label: { key: 'rules.history.unit' } },
      { id: 'ctlSource', label: { key: 'rules.history.source' } },
      { id: 'ctlActor', label: { key: 'rules.history.actor' } },
      { id: 'ctlUndo', label: { key: 'rulesUndo.link' }, to: '/rules/history#change-sets' },
      { id: 'ctlPager' },
    ],
    numbers: [
      { id: 'numIssues' },
      { id: 'numOdoo', label: { key: 'odooValues.block.hintPartial', values: { n: 63, listed: '50', shown: '63' } } },
      { id: 'numSets' },
    ],
    states: [
      { id: 'hiNoIssues', label: { key: 'rules.history.issuesEmpty' } },
      { id: 'hiNewValues', label: { key: 'odooValues.block.isNew' } },
      { id: 'hiNoOdooValues', label: { key: 'odooValues.block.empty' } },
      { id: 'hiOdooNotLoaded', label: { key: 'odooValues.block.notLoaded.title' } },
      { id: 'hiNoChanges', label: { key: 'rules.history.empty' } },
      { id: 'hiUndone', label: { key: 'rules.history.origin.undoneBy', values: { id: 14 } } },
      { id: 'hiNotUndoable' },
      { id: 'hiRejected', label: { key: 'rules.history.rejected' } },
    ],
  },
};
