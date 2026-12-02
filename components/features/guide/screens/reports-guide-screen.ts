import type { GuideScreenSpec } from '../guide-screen-spec-types';

/** /guide/reports — Excel download and the wrong-rule list (texts: messages/{vi,en}/guide-screen-reports.json). */
export const REPORTS_GUIDE_SCREEN: GuideScreenSpec = {
  purpose: [
    { id: 'what', to: '/reports' },
    { id: 'when', to: '/guide/collection-detail#controls' },
  ],
  blocks: [
    { id: 'blkExport', label: { key: 'reports.export.title' }, to: '/reports#report-export' },
    { id: 'blkRuleWrong', label: { key: 'reports.ruleWrong.title' }, to: '/reports#rule-wrong' },
    { id: 'blkRuleBanner', label: { key: 'errors.rules.noticeTitle' }, to: '/guide/rules#states' },
  ],
  columns: [
    {
      id: 'ruleWrong',
      title: { key: 'reports.ruleWrong.title' },
      items: [
        { id: 'colProduct', label: { key: 'reports.ruleWrong.columns.product' }, to: '/guide/product-detail' },
        { id: 'colCheck', label: { key: 'reports.ruleWrong.columns.check' } },
        { id: 'colReview', label: { key: 'reports.ruleWrong.columns.review' } },
        { id: 'colNote', label: { key: 'reports.ruleWrong.columns.note' } },
        { id: 'colUpdated', label: { key: 'reports.ruleWrong.columns.updated' } },
      ],
    },
  ],
  controls: [
    { id: 'ctlScopeAll', label: { key: 'reports.form.scopeAll' } },
    { id: 'ctlScopeCollection', label: { key: 'reports.form.scopeCollection' } },
    { id: 'ctlScopeSeason', label: { key: 'reports.form.scopeSeason' }, to: '/guide/season-detail' },
    { id: 'ctlArea', label: { key: 'reports.form.area' } },
    { id: 'ctlStatus', label: { key: 'reports.form.status' } },
    { id: 'ctlReview', label: { key: 'reports.form.review' } },
    { id: 'ctlIssues', label: { key: 'reports.form.issues' } },
    { id: 'ctlDownload', label: { key: 'reports.form.download' } },
  ],
  numbers: [
    { id: 'numRuleWrong', label: { key: 'reports.ruleWrong.hint', values: { n: 0, shown: '0' } } },
    { id: 'numFilterLogic' },
    { id: 'numSheets' },
  ],
  states: [
    { id: 'stNoRuleWrong', label: { key: 'reports.ruleWrong.emptyTitle' }, to: '/guide/product-detail#columns' },
    { id: 'stNeedPick', label: { key: 'reports.form.pickSeason' } },
    { id: 'stEmptyFile' },
    { id: 'stNoSeasons', label: { key: 'reports.form.seasonEmpty' }, to: '/rules/shared#shared-seasons' },
    { id: 'stLoadError', label: { key: 'errors.load.title' } },
  ],
};
