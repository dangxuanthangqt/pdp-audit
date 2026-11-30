import { getDataDir, getDbFilePath } from '@/lib/db/paths';
import { baseUrl, MAX_REQUESTS_PER_SECOND, PDP_HTML_MAX_AGE, secretHeaderFromEnv } from '@/lib/fetch/fetch-config';
import { loadAllRules, ruleErrorLines } from '@/lib/rules/load-all-rules';
import { guarded, ok, type Loaded } from '@/components/features/shared/load-result';

/** Whether the Cloudflare secret header is usable. Only the state is exposed, never the name or the value. */
export type SecretHeaderState = 'configured' | 'not_set' | 'invalid';

export interface SettingsView {
  storeUrl: string;
  requestsPerSecond: number;
  pdpHtmlMaxAgeHours: number;
  timezone: string;
  dataDir: string;
  dbFile: string;
  secretHeader: SecretHeaderState;
  /** Logical field -> Odoo column (config/odoo_columns.yaml); null when that file is invalid. */
  odooColumns: [field: string, column: string][] | null;
  /** config/settings.yaml thresholds; null when invalid. */
  thresholds: { oldSkuMax: number | undefined; wreathNewMin: number | undefined } | null;
  ruleErrors: string[];
}

function secretHeaderState(): SecretHeaderState {
  try {
    return secretHeaderFromEnv() ? 'configured' : 'not_set';
  } catch {
    return 'invalid'; // set but malformed: the error message names the setting, not the value, and is shown by scan jobs
  }
}

/** Read-only settings: everything comes from the environment and the config files, none of it is editable here. */
export async function loadSettings(): Promise<Loaded<SettingsView>> {
  return guarded(() => {
    const rules = loadAllRules();
    return ok({
      storeUrl: baseUrl(),
      requestsPerSecond: MAX_REQUESTS_PER_SECOND,
      pdpHtmlMaxAgeHours: PDP_HTML_MAX_AGE / 3600,
      timezone: process.env.PDP_TIMEZONE?.trim() || Intl.DateTimeFormat().resolvedOptions().timeZone,
      dataDir: getDataDir(),
      dbFile: getDbFilePath(),
      secretHeader: secretHeaderState(),
      odooColumns: rules.ok ? Object.entries(rules.rules.odooColumns) : null,
      thresholds: rules.ok ? { oldSkuMax: rules.rules.settings.old_sku_max, wreathNewMin: rules.rules.settings.wreath_new_min } : null,
      ruleErrors: rules.ok ? [] : ruleErrorLines(rules.errors),
    });
  });
}
