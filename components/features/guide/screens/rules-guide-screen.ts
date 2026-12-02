import type { GuideScreenSpec } from '../guide-screen-spec-types';
import { RULES_CATALOG_GUIDE_PART } from './rules-catalog-guide-screen';
import { RULES_HISTORY_GUIDE_PART } from './rules-history-guide-screen';
import { RULES_IMPORT_GUIDE_PART } from './rules-import-guide-screen';
import { RULES_PRODUCT_TYPES_GUIDE_PART } from './rules-product-types-guide-screen';
import { RULES_PROFILE_EDIT_GUIDE_PART } from './rules-profile-edit-guide-screen';
import { RULES_SHARED_EDIT_GUIDE_PART } from './rules-shared-edit-guide-screen';
import { RULES_SHARED_GUIDE_PART } from './rules-shared-guide-screen';
import { RULES_UNDO_GUIDE_PART } from './rules-undo-guide-screen';

/**
 * /guide/rules — the 4 Rules tabs on one page (texts: messages/{vi,en}/guide-screen-rules.json): purpose, one part per
 * tab in tab order, the parts of the import screen, the profile edit pages, the shared settings edit pages and the undo page (not tabs), then the situations shared by every tab.
 */
export const RULES_GUIDE_SCREEN: GuideScreenSpec = {
  purpose: [
    { id: 'what', to: '/rules' },
    { id: 'when', to: '/rules/history#unknown-odoo-values' },
    { id: 'tabs', to: '/rules' },
    { id: 'edit', to: '/rules' },
    { id: 'import', to: '/rules/import' },
    { id: 'english' },
    { id: 'origin', to: '/rules/history#change-sets' },
    { id: 'decision', label: { key: 'rules.decision.plain', values: { meta: { key: 'rules.decision.originalRules' }, source: { key: 'rules.decision.originalRulesFile' } } } },
  ],
  parts: [RULES_PRODUCT_TYPES_GUIDE_PART, RULES_CATALOG_GUIDE_PART, RULES_SHARED_GUIDE_PART, RULES_HISTORY_GUIDE_PART, RULES_IMPORT_GUIDE_PART, RULES_PROFILE_EDIT_GUIDE_PART, RULES_SHARED_EDIT_GUIDE_PART, RULES_UNDO_GUIDE_PART],
  states: [
    { id: 'stStale', label: { key: 'rules.state.staleTitle' } },
    { id: 'stEmpty', label: { key: 'rules.state.emptyTitle' } },
    { id: 'stInvalid', label: { key: 'errors.rules.noticeTitle' } },
    { id: 'stLoadError', label: { key: 'errors.load.title' } },
    { id: 'stRuleWrong', to: '/reports#rule-wrong' },
  ],
};
