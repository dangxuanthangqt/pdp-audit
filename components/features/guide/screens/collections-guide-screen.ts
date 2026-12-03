import type { GuideScreenSpec } from '../guide-screen-spec-types';

/** /guide/collections — the Collections list (texts: messages/{vi,en}/guide-screen-collections.json). */
export const COLLECTIONS_GUIDE_SCREEN: GuideScreenSpec = {
  purpose: [
    { id: 'what', to: '/sources#odoo-upload' },
    { id: 'next', to: '/guide/collection-detail' },
  ],
  blocks: [
    { id: 'scopeLine' },
    { id: 'siteLinksErrorBanner', label: { key: 'collections.siteLinksError' }, to: '#states' },
    { id: 'toolbar', to: '#controls' },
    { id: 'table', label: { key: 'collections.table.label' } },
  ],
  columns: [
    {
      id: 'list',
      title: { key: 'collections.table.label' },
      items: [
        { id: 'colTitle', label: { key: 'collections.table.columns.title' } },
        { id: 'colHandle', label: { key: 'collections.table.columns.handle' } },
        { id: 'colProducts', label: { key: 'collections.table.columns.products' } },
        { id: 'colScanned', label: { key: 'collections.table.columns.scanned' } },
        { id: 'colFail', label: { key: 'collections.table.columns.fail' } },
        { id: 'colManual', label: { key: 'collections.table.columns.manual' } },
        { id: 'colPending', label: { key: 'collections.table.columns.pending' }, to: '/guide/image-check' },
        { id: 'colDone', label: { key: 'collections.table.columns.done' } },
        { id: 'colLive', label: { key: 'collections.table.columns.live' } },
      ],
    },
  ],
  controls: [
    { id: 'search', label: { key: 'collections.filters.search' } },
    { id: 'scannedOnly', label: { key: 'collections.filters.scannedOnly' } },
    { id: 'showAll', label: { key: 'collections.filters.showAll' } },
    { id: 'clearFilters', label: { key: 'common.filter.clear' } },
    { id: 'sort' },
    { id: 'openBar', label: { key: 'shell.openCollection.label' } },
    { id: 'editBubbles', label: { key: 'rulesSharedEdit.entry.screenSettings.collection-children' } },
  ],
  numbers: [
    { id: 'numFailManual' },
    { id: 'numPending' },
    { id: 'numAge' },
    { id: 'numScope' },
    { id: 'numDone' },
    { id: 'numFormat' },
  ],
  states: [
    { id: 'firstUse', label: { key: 'collections.table.firstUse.title' }, to: '/sources' },
    { id: 'noMatch', label: { key: 'collections.table.emptyTitle' } },
    { id: 'linksUnknown', to: '/' },
    { id: 'siteLinksError', label: { key: 'collections.siteLinksError' }, to: '/' },
    { id: 'notScanned', to: '/guide/collection-detail#controls' },
    { id: 'staleScan' },
    { id: 'loadError', label: { key: 'errors.load.title' }, to: '/guide#troubleshooting' },
  ],
};
