import type { GuideScreenSpec } from '../guide-screen-spec-types';

/** /guide/product-detail — one product (texts: messages/{vi,en}/guide-screen-product-detail.json). */
export const PRODUCT_DETAIL_GUIDE_SCREEN: GuideScreenSpec = {
  purpose: [
    { id: 'what' },
    { id: 'from', to: '/collections' },
  ],
  blocks: [
    { id: 'header', label: { key: 'productDetail.openLive' } },
    { id: 'inCollections', label: { key: 'productDetail.inCollections' } },
    { id: 'reopenedBanner', label: { key: 'productDetail.reopened', values: { day: '2026-11-20' } }, to: '/guide/collection-detail#numbers' },
    { id: 'fixedBanner', label: { key: 'productDetail.fixedStillFailing' } },
    { id: 'donePanel', label: { key: 'productDetail.done' }, to: '/guide/collection-detail#controls' },
    { id: 'checksPanel', label: { key: 'productDetail.checks.title' }, to: '#columns' },
    { id: 'imagePanel', label: { key: 'productDetail.imageCheck.title' }, to: '#controls' },
    { id: 'imagesPanel', label: { key: 'productDetail.images' } },
    { id: 'sitePanel', label: { key: 'productDetail.facts.siteTitle' } },
    { id: 'odooPanel', label: { key: 'productDetail.facts.odooTitle' } },
    { id: 'historyPanel', label: { key: 'productDetail.history.title' }, to: '#columns' },
  ],
  columns: [
    {
      id: 'checks',
      title: { key: 'productDetail.checks.title' },
      items: [
        { id: 'colCheck', label: { key: 'productDetail.checks.columns.check' }, to: '/guide/collection-detail#columns' },
        { id: 'colSite', label: { key: 'productDetail.checks.columns.site' }, to: '/guide/collection-detail#columns' },
        { id: 'colRule', label: { key: 'productDetail.checks.columns.rule' }, to: '/guide/collection-detail#columns' },
        { id: 'colResult', label: { key: 'productDetail.checks.columns.result' }, to: '/guide/collection-detail#columns' },
        { id: 'colReview', label: { key: 'productDetail.checks.columns.review' }, to: '/guide/collection-detail#columns' },
        { id: 'colNote', label: { key: 'productDetail.checks.columns.note' }, to: '/guide/collection-detail#columns' },
        { id: 'colRuleWrong', label: { key: 'productDetail.checks.columns.ruleWrong' }, to: '/reports' },
      ],
    },
    {
      id: 'history',
      title: { key: 'productDetail.history.title' },
      items: [
        { id: 'colHistCheck', label: { key: 'productDetail.history.columns.check' } },
        { id: 'colCheckedAt', label: { key: 'productDetail.history.columns.checkedAt' } },
        { id: 'colCurrent', label: { key: 'productDetail.history.columns.current' } },
        { id: 'colHistReview', label: { key: 'productDetail.history.columns.review' } },
        { id: 'colReviewedAt', label: { key: 'productDetail.history.columns.reviewedAt' } },
        { id: 'colAtReview', label: { key: 'productDetail.history.columns.atReview' } },
      ],
    },
  ],
  controls: [
    { id: 'doneButton', label: { key: 'listing.done.button' }, to: '/guide/collection-detail#controls' },
    { id: 'undoDone', label: { key: 'listing.done.undo' } },
    { id: 'ruleWrongToggle', label: { key: 'productDetail.checks.columns.ruleWrong' } },
    { id: 'verdict', label: { key: 'imageCheck.feedback.heading' }, to: '/guide/image-check' },
    { id: 'imageNote', label: { key: 'imageCheck.feedback.saveNote' } },
    { id: 'details', label: { key: 'listing.check.details' } },
    { id: 'gallery' },
  ],
  numbers: [
    { id: 'numRows', label: { key: 'productDetail.checks.hint', values: { n: 18, shown: '18' } } },
    { id: 'numWorst', to: '/guide/collection-detail#numbers' },
    { id: 'numImage', to: '/guide/image-check' },
    { id: 'numFlash' },
    { id: 'numLicense' },
    { id: 'numHistoryOrder' },
  ],
  states: [
    { id: 'notInOdoo', label: { key: 'productDetail.facts.odooMissing' }, to: '/sources#odoo-upload' },
    { id: 'imageNotChecked', to: '/guide/image-check' },
    { id: 'feedbackReadFailed', label: { key: 'imageCheck.feedback.readFailed', values: { error: '…' } } },
    { id: 'noImages', label: { key: 'productDetail.gallery.none' } },
    { id: 'ruleWrongFailed', label: { key: 'productDetail.checks.saveFailed' } },
    { id: 'notFound', to: '/collections' },
    { id: 'loadError', label: { key: 'errors.load.title' }, to: '/guide#troubleshooting' },
  ],
};
