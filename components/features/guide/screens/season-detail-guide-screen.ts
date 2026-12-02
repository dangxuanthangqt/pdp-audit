import type { GuideScreenSpec } from '../guide-screen-spec-types';

/** Sample summary of one occasion for `season.detail.descriptionChecked` (plurals need `n…` numbers and shown strings). */
const SUMMARY_SAMPLE = {
  nCollections: 27, collections: '27', pdps: '1,259', nPartB: 11, partB: '11', title: 'Christmas', checkedAt: '2026-12-02 00:49',
};

/**
 * /guide/season-detail — one occasion, /season/[slug] (texts: messages/{vi,en}/guide-screen-season-detail.json). Part B
 * is the product listing of a collection: only what differs is written here, the rest links /guide/collection-detail.
 */
export const SEASON_DETAIL_GUIDE_SCREEN: GuideScreenSpec = {
  purpose: [
    { id: 'what', to: '/guide/season' },
    { id: 'summary', label: { key: 'season.detail.descriptionChecked', values: SUMMARY_SAMPLE } },
  ],
  blocks: [
    { id: 'intro', to: '/season' },
    { id: 'partA', label: { key: 'season.partA.title' }, to: '#columns' },
    { id: 'partB', label: { key: 'season.detail.partBTitle', values: { title: 'Christmas' } }, to: '/guide/collection-detail#columns' },
    { id: 'notOnSite', label: { key: 'season.partB.notOnSite', values: { n: 1, shown: '1', skus: 'LP15753' } } },
  ],
  columns: [
    {
      id: 'partA',
      title: { key: 'season.partA.title' },
      items: [
        { id: 'colCollection', label: { key: 'season.partA.columns.collection' } },
        { id: 'colProducts', label: { key: 'season.partA.columns.products' } },
        { id: 'colFail', label: { key: 'season.partA.columns.fail' } },
        { id: 'colManual', label: { key: 'season.partA.columns.manual' } },
        { id: 'colDone', label: { key: 'season.partA.columns.done' } },
        { id: 'colLastScan', label: { key: 'season.partA.columns.lastScan' } },
        { id: 'colList', label: { key: 'season.partA.columns.list' } },
      ],
    },
    {
      id: 'partB',
      title: { key: 'season.detail.partBTitle', values: { title: 'Christmas' } },
      items: [
        { id: 'sameTable', label: { key: 'listing.label.season', values: { title: 'Christmas' } }, to: '/guide/collection-detail#columns' },
        { id: 'gapRow' },
      ],
    },
  ],
  controls: [
    { id: 'refresh', label: { key: 'season.detail.refresh' } },
    { id: 'refreshPdp' },
    { id: 'export', label: { key: 'season.detail.export' } },
    { id: 'filters', label: { key: 'listing.filters.area' }, to: '/guide/collection-detail#controls' },
    { id: 'noBulkPass', to: '/guide/collection-detail#controls' },
    { id: 'back', to: '/season' },
  ],
  numbers: [
    { id: 'shown', label: { key: 'listing.shownCount', values: { n: 11, shown: '11', total: '11' } } },
    { id: 'lastChecked', label: { key: 'season.detail.descriptionChecked', values: SUMMARY_SAMPLE } },
  ],
  states: [
    { id: 'incomplete', label: { key: 'season.partB.incompleteTitle' } },
    { id: 'noPartA', label: { key: 'season.partA.empty' }, to: '/guide/rules' },
    { id: 'emptyB', label: { key: 'listing.table.emptyTitle' } },
    { id: 'rulesInvalid', label: { key: 'errors.rules.noticeTitle' }, to: '/guide/rules' },
    { id: 'unknownSlug', to: '/season' },
    { id: 'loadError', label: { key: 'errors.load.title' } },
  ],
};
