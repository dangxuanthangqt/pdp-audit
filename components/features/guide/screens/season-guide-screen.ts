import type { GuideScreenSpec } from '../guide-screen-spec-types';

/** /guide/season — the list of upcoming occasions (texts: messages/{vi,en}/guide-screen-season.json). */
export const SEASON_GUIDE_SCREEN: GuideScreenSpec = {
  purpose: [
    { id: 'what', to: '/' },
    { id: 'twoParts' },
    { id: 'next', to: '/guide/season-detail' },
  ],
  blocks: [
    { id: 'panel', label: { key: 'season.panel.title' } },
    { id: 'sources', label: { key: 'season.panel.sourcesFetched', values: { sources: 'Google, calendar rules', day: '2026-11-27' } } },
    { id: 'undated', label: { key: 'season.panel.undated', values: { occasions: '…' } } },
  ],
  columns: [
    {
      id: 'panel',
      title: { key: 'season.panel.title' },
      items: [
        { id: 'colOccasion', label: { key: 'season.panel.columns.occasion' }, to: '/guide/season-detail' },
        { id: 'colDate', label: { key: 'season.panel.columns.date' } },
        { id: 'colLeft', label: { key: 'season.panel.columns.left' } },
        { id: 'colCollections', label: { key: 'season.panel.columns.collections' } },
        { id: 'colPartB', label: { key: 'season.panel.columns.notInCollection' }, to: '/guide/season-detail#columns' },
      ],
    },
  ],
  controls: [
    { id: 'editSeasons', label: { key: 'rulesSharedEdit.entry.screenSettings.seasons' } },
    { id: 'refreshHolidays', label: { key: 'season.panel.refresh' } },
    { id: 'expandCollections', label: { key: 'season.panel.collections', values: { n: 27, shown: '27' } } },
  ],
  numbers: [
    { id: 'window', label: { key: 'season.panel.lookahead', values: { n: 90, shown: '90' } } },
    {
      id: 'pdp',
      label: { key: 'season.panel.collectionsChecked', values: { n: 27, shown: '27', pdps: '1,259', fail: '28', percent: '0' } },
    },
    { id: 'notLoaded', label: { key: 'season.panel.notLoaded', values: { n: 3, shown: '3' } } },
    { id: 'partB', label: { key: 'season.panel.columns.notInCollection' } },
    { id: 'approx', label: { key: 'season.panel.approx' }, to: '/guide/season-detail#controls' },
  ],
  states: [
    { id: 'stale', label: { key: 'season.panel.staleTitle' } },
    { id: 'sourceErrors', label: { key: 'season.panel.errorsTitle' } },
    { id: 'noneInWindow', label: { key: 'season.panel.noneInWindow', values: { n: 90, shown: '90' } } },
    { id: 'undatedAction', label: { key: 'season.panel.undated', values: { occasions: '…' } } },
    { id: 'rulesInvalid', label: { key: 'errors.rules.noticeTitle' }, to: '/guide/rules' },
    { id: 'loadError', label: { key: 'errors.load.title' } },
  ],
};
