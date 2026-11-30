// What the job handlers get from outside, injectable so tests run every job against fakes (no network, ever).
// `storefront()` is called once per job: each job has its own PoliteClient, so the client's 429 flag ("limited") and
// its slow-down never leak from one job into the next (follow-up group C).

import { nowIso } from '@/lib/db/time';
import type { HolidayProvider, IsoDate } from '@/lib/domain/season';
import { Storefront } from '@/lib/fetch/storefront';
import { loadAllRules, ruleErrorLines, type LoadRulesResult } from '@/lib/rules/load-all-rules';
import { defaultProviders } from '@/lib/season/holiday-providers';
import { defaultAccessProbe, type AccessProbe } from './check-access';

export interface JobDeps {
  /** A new storefront (and so a new PoliteClient) for one job. */
  storefront: () => Storefront;
  holidayProviders: () => HolidayProvider[];
  loadRules: () => LoadRulesResult;
  /** Today in PDP_TIMEZONE (default: the machine zone), like Python `date.today()`. */
  today: () => IsoDate;
  /** Folder of hand-dropped Odoo exports (default `<data>/odoo`). */
  odooDropDir?: string;
  access: AccessProbe;
}

export const defaultJobDeps: JobDeps = {
  storefront: () => new Storefront(),
  holidayProviders: defaultProviders,
  loadRules: () => loadAllRules(),
  today: () => nowIso().slice(0, 10),
  access: defaultAccessProbe,
};

/** A checking job refuses to run on invalid rules (decision W4). */
export class RulesInvalid extends Error {
  constructor(readonly lines: string[]) {
    super(`The rule files have errors; fix them before running checks:\n${lines.join('\n')}`);
    this.name = 'RulesInvalid';
  }
}

export function assertRulesValid(deps: Pick<JobDeps, 'loadRules'>): void {
  const r = deps.loadRules();
  if (!r.ok) throw new RulesInvalid(ruleErrorLines(r.errors));
}
