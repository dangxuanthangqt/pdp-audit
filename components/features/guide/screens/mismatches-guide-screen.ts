import type { GuideScreenSpec } from '../guide-screen-spec-types';

/** /guide/mismatches — Source mismatches (texts: messages/{vi,en}/guide-screen-mismatches.json). */
export const MISMATCHES_GUIDE_SCREEN: GuideScreenSpec = {
  purpose: [
    { id: 'what' },
    { id: 'notListed' },
    { id: 'next' },
  ],
  blocks: [
    { id: 'tabs', label: { key: 'mismatches.groupsNav' }, to: '#controls' },
    { id: 'gridOnly', label: { key: 'mismatches.group.grid_only' } },
    { id: 'shopifyOnly', label: { key: 'mismatches.group.shopify_only' } },
    { id: 'notInOdoo', label: { key: 'mismatches.group.not_in_odoo' } },
    { id: 'duplicateTitle', label: { key: 'mismatches.group.duplicate_title' } },
    { id: 'groupPanel', label: { key: 'mismatches.productCount', values: { n: 204, shown: '204' } } },
  ],
  columns: [
    {
      id: 'group',
      items: [
        { id: 'colProduct', label: { key: 'mismatches.columns.product' } },
        { id: 'colSku', label: { key: 'mismatches.columns.sku' } },
        { id: 'colHandle', label: { key: 'mismatches.columns.handle' } },
        { id: 'colCollection', label: { key: 'mismatches.columns.collection' } },
        { id: 'colDetail', label: { key: 'mismatches.columns.detail' } },
      ],
    },
  ],
  controls: [
    { id: 'tabAll', label: { key: 'common.filter.all' }, to: '/mismatches' },
    { id: 'tabGroup' },
    { id: 'sort' },
  ],
  numbers: [
    { id: 'counts', label: { key: 'mismatches.productCount', values: { n: 26, shown: '26' } } },
  ],
  states: [
    { id: 'emptyGroup', label: { key: 'mismatches.emptyGroup' } },
    { id: 'neverScanned', to: '/guide/collection-detail' },
    { id: 'loadError', label: { key: 'errors.load.title' } },
  ],
};
