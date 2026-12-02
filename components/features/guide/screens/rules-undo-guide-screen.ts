import type { GuidePart } from '../guide-screen-spec-types';

/**
 * /guide/rules › Hoàn tác lần #N (texts: messages/{vi,en}/guide-screen-rules.json under `undo`). The page that reviews and applies
 * the undo of one change set, reached from the button at the top of an opened change set in the History tab. Sample number: 12.
 */
export const RULES_UNDO_GUIDE_PART: GuidePart = {
  id: 'undo',
  messageKey: 'undo',
  label: { key: 'rulesUndo.page.title', values: { id: 12 } },
  sections: {
    blocks: [
      { id: 'unFlow', to: '/rules/history#change-sets' },
      { id: 'unWhich' },
      { id: 'unBlocked' },
      { id: 'unDrift' },
      { id: 'unRedo' },
      { id: 'unImpact' },
      { id: 'unReason' },
      { id: 'unBackup' },
    ],
    controls: [{ id: 'ctlUndoApply', label: { key: 'rulesUndo.confirm.apply' } }],
    states: [{ id: 'unBlockedState', label: { key: 'rulesUndo.blocked.title', values: { id: 12 } } }],
  },
};
