import { getDataDir, getDbFilePath } from '@/lib/db/paths';
import { baseUrl, MAX_REQUESTS_PER_SECOND, PDP_HTML_MAX_AGE, secretHeaderFromEnv } from '@/lib/fetch/fetch-config';
import { loadAllRules, ruleErrorLines, ruleFileResult } from '@/lib/rules/load-all-rules';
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
  /** Logical field -> Odoo column (rule unit shared/odoo-columns); null while that unit is blocked or missing. */
  odooColumns: [field: string, column: string][] | null;
  /** The shared thresholds (rule unit shared/thresholds); null while the rules block the checks. */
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

/** Read-only settings: everything comes from the environment and the rules in the database, none of it is editable here. */
export async function loadSettings(): Promise<Loaded<SettingsView>> {
  return guarded(() => {
    const rules = loadAllRules();
    const columns = ruleFileResult(rules, 'odooColumns', 'odoo-load'); // the Odoo load reads this unit on its own
    return ok({
      storeUrl: baseUrl(),
      requestsPerSecond: MAX_REQUESTS_PER_SECOND,
      pdpHtmlMaxAgeHours: PDP_HTML_MAX_AGE / 3600,
      timezone: process.env.PDP_TIMEZONE?.trim() || Intl.DateTimeFormat().resolvedOptions().timeZone,
      dataDir: getDataDir(),
      dbFile: getDbFilePath(),
      secretHeader: secretHeaderState(),
      odooColumns: 'value' in columns ? Object.entries(columns.value) : null,
      thresholds: rules.ok ? { oldSkuMax: rules.rules.settings.old_sku_max, wreathNewMin: rules.rules.settings.wreath_new_min } : null,
      ruleErrors: rules.ok ? [] : ruleErrorLines(rules.errors),
    });
  });
}
