import type { GuideScreenSpec } from '../guide-screen-spec-types';

/** /guide/settings — Settings (texts: messages/{vi,en}/guide-screen-settings.json). The page has no table. */
export const SETTINGS_GUIDE_SCREEN: GuideScreenSpec = {
  purpose: [
    { id: 'what' },
    { id: 'when', to: '/guide/rules#shared' },
  ],
  blocks: [
    { id: 'connection', label: { key: 'settings.connection.title' } },
    { id: 'machine', label: { key: 'settings.machine.title' } },
    { id: 'backup', label: { key: 'settings.backup.title' }, to: '/settings#settings-backup' },
    { id: 'odooColumns', label: { key: 'settings.odooColumns.title' }, to: '/guide/rules#shared' },
    { id: 'thresholds', label: { key: 'settings.thresholds.title' } },
    { id: 'ruleErrors', to: '/rules' },
  ],
  controls: [
    { id: 'backupButton', label: { key: 'settings.backup.button' } },
    { id: 'backupResult', label: { key: 'settings.backup.createdChecked', values: { file: '…', size: '41.2', integrity: 'ok' } } },
  ],
  numbers: [
    { id: 'nStoreUrl', label: { key: 'settings.connection.storeUrl' } },
    { id: 'nRate', label: { key: 'settings.connection.rate' } },
    { id: 'nPdpHtml', label: { key: 'settings.connection.pdpHtml' } },
    { id: 'nSecret', label: { key: 'settings.connection.secretHeader' } },
    { id: 'nTimezone', label: { key: 'settings.machine.timezone' }, to: '/guide/season' },
    { id: 'nOldSkuMax', label: { key: 'settings.thresholds.oldSkuMax', values: { value: '5000' } } },
    { id: 'nWreathNewMin', label: { key: 'settings.thresholds.wreathNewMin', values: { value: '5500' } } },
  ],
  states: [
    { id: 'stBackupFailed', label: { key: 'settings.backup.failed' } },
    { id: 'stColumnsUnreadable', label: { key: 'settings.odooColumns.unreadable' }, to: '/rules' },
    { id: 'stRulesInvalid', to: '/rules' },
    { id: 'stLoadError', label: { key: 'errors.load.title' } },
  ],
};
