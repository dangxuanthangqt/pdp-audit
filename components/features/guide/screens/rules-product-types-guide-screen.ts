import type { GuidePart } from '../guide-screen-spec-types';

/** /guide/rules › Hồ sơ sản phẩm (texts: messages/{vi,en}/guide-screen-rules.json under `productTypes`). */
export const RULES_PRODUCT_TYPES_GUIDE_PART: GuidePart = {
  id: 'product-types',
  messageKey: 'productTypes',
  label: { key: 'rules.tabs.productTypes' },
  sections: {
    blocks: [
      { id: 'ptProfile' },
      { id: 'ptGroupRow', label: { key: 'rules.productTypes.all', values: { shown: '72' } } },
      { id: 'ptTable', label: { key: 'rules.tabs.productTypes' } },
      { id: 'ptOpenRow', to: '/rules#product-types' },
      { id: 'ptName', label: { key: 'rules.productTypes.detail.name' }, to: '/rules/shared#shared-naming--pattern_sets' },
      { id: 'ptDesc', label: { key: 'rules.productTypes.detail.description' } },
      { id: 'ptNotes', label: { key: 'rules.productTypes.detail.notes' } },
      { id: 'ptCatalog', label: { key: 'rules.productTypes.detail.catalogRules', values: { shown: '27' } }, to: '/rules/catalog' },
      { id: 'ptRecent', label: { key: 'rules.recent.heading' }, to: '/rules/history#change-sets' },
      { id: 'ptIssues' },
    ],
    columns: [
      {
        id: 'profiles',
        title: { key: 'rules.tabs.productTypes' },
        items: [
          { id: 'colConfiguration', label: { key: 'rules.productTypes.columns.configuration' } },
          { id: 'colGroup', label: { key: 'rules.productTypes.columns.group' } },
          { id: 'colPriceMethod', label: { key: 'rules.productTypes.columns.priceMethod' } },
          { id: 'colNamePattern', label: { key: 'rules.productTypes.columns.namePattern' } },
          { id: 'colCoverInside', label: { key: 'rules.productTypes.columns.coverInside' }, to: '/rules/catalog#area-description' },
          { id: 'colWarnings', label: { key: 'rules.productTypes.columns.warnings' }, to: '/rules/history#rule-issues' },
        ],
      },
      {
        // No name on screen: the heading is the message `productTypes.tables.prices`.
        id: 'prices',
        items: [{ id: 'colPriceRow' }, { id: 'colNonLicense' }, { id: 'colLicense' }],
      },
    ],
    controls: [
      { id: 'ctlGroup', label: { key: 'rules.tabCount', values: { label: { key: 'rules.labels.productTypeGroup.floral' }, shown: '9' } } },
      { id: 'ctlAudit', label: { key: 'rules.productTypes.audit' }, to: '/rules/catalog#area-pre-check' },
      { id: 'ctlSearch', label: { key: 'rules.productTypes.search' } },
      { id: 'ctlClear', label: { key: 'common.filter.clear' } },
    ],
    numbers: [
      { id: 'numCounts', label: { key: 'rules.productTypes.hint', values: { n: 72, shown: '72' } } },
      { id: 'numCompare', to: '/rules/catalog#area-price' },
      { id: 'numMethods', to: '#catalog' },
      { id: 'numNullPrice' },
      { id: 'numExtraPrice', to: '/rules/catalog#area-price' },
      { id: 'numSingleItem' },
    ],
    states: [
      { id: 'ptEmpty', label: { key: 'rules.productTypes.emptyTitle' } },
      { id: 'ptNoProfile', to: '/rules/history#unknown-odoo-values' },
    ],
  },
};
