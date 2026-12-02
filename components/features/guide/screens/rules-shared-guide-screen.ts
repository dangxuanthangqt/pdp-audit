import type { GuidePart } from '../guide-screen-spec-types';

/** /guide/rules › Cấu hình chung (texts: messages/{vi,en}/guide-screen-rules.json under `shared`). */
export const RULES_SHARED_GUIDE_PART: GuidePart = {
  id: 'shared',
  messageKey: 'shared',
  label: { key: 'rules.tabs.shared' },
  sections: {
    blocks: [
      { id: 'shRow', to: '/rules/shared#shared-thresholds' },
      { id: 'shThresholds', label: { key: 'rules.labels.sharedUnit.thresholds' }, to: '/rules/shared#shared-thresholds' },
      { id: 'shRecent', label: { key: 'rules.recent.heading' }, to: '/rules/history#change-sets' },
    ],
    // One kind of table in this tab, no name of its own: no heading.
    columns: [{ id: 'sharedTables', items: [{ id: 'colSharedKey', label: { key: 'rules.shared.keyColumn' } }] }],
    states: [{ id: 'shNotSet', label: { key: 'rules.shared.notSet' } }],
  },
};
