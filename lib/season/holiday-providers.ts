// Holiday sources in priority order (Python `holidays.py` providers): Google's public holiday calendars, Hebcal,
// Nager.Date (Singapore) and the offline rule provider (fixed days, ranges, computed rules). Network providers take an
// injectable PoliteClient (tests: a fake transport); they fail with FetchError or HolidaySourceError.

import { z } from 'zod';
import type { Holiday, HolidayProvider } from '@/lib/domain/season';
import type { IsoDate } from '@/lib/domain/season';
import { PoliteClient, type PoliteClientOptions } from '@/lib/fetch/polite-client';
import { pyQuote, pyUrlencode } from '@/lib/fetch/py-url';
import type { OccasionConfig } from '@/lib/rules/schemas-config';
import { applyRule, DateRuleError, monthDay, runs, yearOf } from './date-rules';
import { HolidaySourceError } from './holiday-source-error';
import { parseIcs } from './ics-parse';

type Occasions = Readonly<Record<string, OccasionConfig>>;
type Client = Pick<PoliteClient, 'getText'>;

/** The client of a holiday source: no disk cache, and a 429 from it never goes into the lovepop.com evidence log. */
export const createHolidayClient = (base: string, opts: PoliteClientOptions = {}): PoliteClient =>
  new PoliteClient(base, { cacheDir: null, rateLimitLog: null, ...opts });

/** Public "Holidays in …" calendars. */
export const GOOGLE_CALENDARS: Readonly<Record<string, string>> = {
  'United States': 'en.usa#holiday@group.v.calendar.google.com',
  Jewish: 'en.judaism#holiday@group.v.calendar.google.com',
  Islamic: 'en.islamic#holiday@group.v.calendar.google.com',
  Hindu: 'en.hinduism#holiday@group.v.calendar.google.com',
  China: 'en.china#holiday@group.v.calendar.google.com',
};
/** Singapore holiday names → the names used in the US. */
const FRIENDLY_NAMES: Readonly<Record<string, string>> = {
  'Hari Raya Puasa': 'Eid al-Fitr', 'Hari Raya Haji': 'Eid al-Adha', Deepavali: 'Diwali', 'Chinese New Year': 'Lunar New Year',
};

/** Lower wins: web calendars first, computed dates last. */
export function sourceRank(source: string): number {
  const i = ['Google', 'Hebcal', 'Nager'].findIndex((prefix) => source.startsWith(prefix));
  return i < 0 ? 9 : i;
}

/** Display name: the occasion itself, or the specific holiday when an occasion has several (Eid al-Fitr / al-Adha). */
const nameFor = (occ: string, names: readonly string[], n: string, friendly: Readonly<Record<string, string>> = {}): string =>
  names.length > 1 ? (friendly[n] ?? n) : occ;

const IsoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}/).transform((s) => s.slice(0, 10));
function readJson<T>(text: string, schema: z.ZodType<T>, what: string): T {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new HolidaySourceError(`${what}: the answer is not JSON`);
  }
  const r = schema.safeParse(data);
  if (!r.success) throw new HolidaySourceError(`${what}: unexpected answer (${r.error.issues[0]?.message ?? 'invalid'})`);
  return r.data;
}

export class RuleProvider implements HolidayProvider {
  static readonly NAME = 'calendar rule';
  readonly name = RuleProvider.NAME;

  holidays(year: number, occasions: Occasions): Holiday[] {
    const out: Holiday[] = [];
    for (const [occ, c] of Object.entries(occasions)) {
      try {
        if (c.fixed) {
          const d = monthDay(year, c.fixed);
          out.push({ occasion: occ, name: occ, start: d, end: d, source: `fixed date (${c.fixed})` });
        } else if (c.range) {
          const [s, e] = c.range;
          const start = monthDay(year, s);
          let end = monthDay(year, e);
          if (end < start) end = monthDay(year + 1, e); // crosses New Year
          out.push({ occasion: occ, name: occ, start, end, source: `fixed range (${s} – ${e})` });
        } else if (c.rule) {
          const d = applyRule(year, c.rule);
          out.push({ occasion: occ, name: occ, start: d, end: d, source: `rule: ${c.rule}` });
        }
      } catch (e) {
        if (!(e instanceof DateRuleError)) throw e; // bad entry in seasons.yaml → that occasion is undated, the others stay
      }
    }
    return out;
  }
}

const skipTitle = (title: string): boolean => title.endsWith(' Eve') || title.includes('(substitute)');

export class GoogleCalendarProvider implements HolidayProvider {
  readonly name = 'Google';
  private events: [IsoDate, string, string][] | null = null;
  private readonly client: Client;
  private readonly calendars: Readonly<Record<string, string>>;

  constructor(client?: Client, calendars?: Readonly<Record<string, string>>) {
    this.client = client ?? createHolidayClient('https://calendar.google.com');
    this.calendars = calendars ?? GOOGLE_CALENDARS;
  }

  /** (date, title, calendar) of every calendar; each file holds several years, so it is read once. */
  private async allEvents(): Promise<[IsoDate, string, string][]> {
    if (this.events === null) {
      const evs: [IsoDate, string, string][] = [];
      for (const [label, cid] of Object.entries(this.calendars)) {
        const text = await this.client.getText(`/calendar/ical/${pyQuote(cid, '')}/public/basic.ics`);
        for (const [d, t] of parseIcs(text)) evs.push([d, t, label]);
      }
      this.events = evs;
    }
    return this.events;
  }

  async holidays(year: number, occasions: Occasions): Promise<Holiday[]> {
    const wanted = Object.entries(occasions).filter(([, c]) => c.google?.length);
    if (!wanted.length) return [];
    const evs = (await this.allEvents()).filter(([, t]) => !skipTitle(t));
    const out: Holiday[] = [];
    for (const [occ, c] of wanted) {
      const names = c.google!;
      for (const n of names) {
        const hits = evs.filter(([, t]) => t.startsWith(n)).map(([d, , label]) => [d, label] as const);
        for (const [start, end] of runs(hits.map(([d]) => d))) {
          if (yearOf(start) !== year) continue;
          const label = hits.find(([d]) => d === start)![1];
          out.push({ occasion: occ, name: nameFor(occ, names, n), start, end, source: `Google (${label})` });
        }
      }
    }
    return out;
  }
}

const HebcalAnswer = z.object({ items: z.array(z.looseObject({ date: IsoDay, title: z.string() })) });

export class HebcalProvider implements HolidayProvider {
  readonly name = 'Hebcal';
  private readonly client: Client;

  constructor(client?: Client) {
    this.client = client ?? createHolidayClient('https://www.hebcal.com');
  }

  async holidays(year: number, occasions: Occasions): Promise<Holiday[]> {
    const wanted = Object.entries(occasions).filter(([, c]) => c.hebcal?.length);
    if (!wanted.length) return [];
    const path = `/hebcal?${pyUrlencode({ v: 1, cfg: 'json', maj: 'on', year })}`;
    const { items } = readJson(await this.client.getText(path), HebcalAnswer, 'Hebcal');
    const out: Holiday[] = [];
    for (const [occ, c] of wanted) {
      const days = items.filter((i) => !i.title.startsWith('Erev ') && c.hebcal!.some((n) => i.title.startsWith(n))).map((i) => i.date);
      for (const [start, end] of runs(days)) out.push({ occasion: occ, name: occ, start, end, source: 'Hebcal' });
    }
    return out;
  }
}

const NagerAnswer = z.array(z.looseObject({ date: IsoDay, name: z.unknown().optional(), localName: z.unknown().optional() }));

export class NagerProvider implements HolidayProvider {
  readonly name: string;
  private readonly client: Client;

  constructor(readonly country: string, readonly key: string, client?: Client) {
    this.name = `Nager.Date (${country})`;
    this.client = client ?? createHolidayClient('https://date.nager.at');
  }

  async holidays(year: number, occasions: Occasions): Promise<Holiday[]> {
    const namesOf = (c: OccasionConfig): string[] => {
      const v = (c as Record<string, unknown>)[this.key];
      return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
    };
    const wanted = Object.entries(occasions).filter(([, c]) => namesOf(c).length);
    if (!wanted.length) return [];
    const items = readJson(await this.client.getText(`/api/v3/PublicHolidays/${year}/${this.country}`), NagerAnswer, this.name);
    const out: Holiday[] = [];
    for (const [occ, c] of wanted) {
      const names = namesOf(c);
      for (const n of names) {
        const days = items.filter((i) => i.name === n || i.localName === n).map((i) => i.date).sort();
        if (days.length) out.push({ occasion: occ, name: nameFor(occ, names, n, FRIENDLY_NAMES), start: days[0]!, end: days[0]!, source: this.name });
      }
    }
    return out;
  }
}

/** The four sources in priority order; env PDP_HOLIDAYS_OFFLINE=1 keeps only the rule provider (no network). */
export const defaultProviders = (): HolidayProvider[] =>
  process.env.PDP_HOLIDAYS_OFFLINE === '1'
    ? [new RuleProvider()]
    : [new GoogleCalendarProvider(), new HebcalProvider(), new NagerProvider('SG', 'nager_sg'), new RuleProvider()];
