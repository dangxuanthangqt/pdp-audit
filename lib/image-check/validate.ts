// Python `validate_results`: check a results file as a whole and list every problem, in Python's words. One problem
// rejects the whole file (ImportProblem); nothing is stored. Messages are Python's f-strings: `str()` of the handle,
// `repr()` of sorted key lists, `str(x).strip()` of reasons and summaries.

import { PASS } from '@/lib/checks/model';
import type { DbHandle } from '@/lib/db/client';
import { products } from '@/lib/db/schema';
import { pyRepr, pyStr, pyTruthy } from '@/lib/py-compat/py-repr';
import { comparePyStr } from '@/lib/py-compat/sorting';
import { pyStrip } from '@/lib/py-compat/str-methods';
import { CHECK_KEYS, GRADES, isGrade, OBSERVATION_KEYS, overallOf, ResultsFile, type CleanResult, type Grade } from './results-schema';

/** `ImportProblem`: the results file is not valid; nothing was stored. */
export class ImportProblem extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImportProblem';
  }
}

const isDict = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);
/** `str(x or "").strip()`. */
const textOf = (v: unknown): string => pyStrip(pyTruthy(v) ? pyStr(v) : '');
const sortedRepr = (keys: Iterable<string>): string => pyRepr([...keys].sort(comparePyStr));
const GRADE_LIST = GRADES.join(', ');

/** The handles of every stored product (`SELECT handle FROM products`). */
export const knownHandles = (h: DbHandle): Set<string> =>
  new Set(h.db.select({ handle: products.handle }).from(products).all().map((r) => r.handle));

function validChecks(where: string, checks: Record<string, unknown>, problems: string[]): Record<string, { status: Grade; reason: string }> {
  const extra = Object.keys(checks).filter((k) => !CHECK_KEYS.includes(k));
  const missing = CHECK_KEYS.filter((k) => !Object.hasOwn(checks, k));
  if (extra.length) problems.push(`${where}: unknown check(s) ${sortedRepr(extra)}`);
  if (missing.length) problems.push(`${where}: missing check(s) ${sortedRepr(missing)}`);
  const cc: Record<string, { status: Grade; reason: string }> = {};
  for (const k of CHECK_KEYS) {
    const c = checks[k];
    if (c === null || c === undefined) continue;
    if (!isDict(c) || !isGrade(c.status)) {
      problems.push(`${where}: ${k}.status must be one of ${GRADE_LIST}`);
      continue;
    }
    const reason = textOf(c.reason);
    if (c.status !== PASS && !reason) problems.push(`${where}: ${k} is ${c.status} without a reason`);
    cc[k] = { status: c.status, reason };
  }
  return cc;
}

/** `validate_results(conn, payload)`: the cleaned results, or ImportProblem listing every problem. */
export function validateResults(known: ReadonlySet<string>, payload: unknown): CleanResult[] {
  const file = ResultsFile.safeParse(payload);
  if (!file.success) throw new ImportProblem("results.json must be an object with a 'results' list");
  const problems: string[] = [];
  const clean: CleanResult[] = [];
  const seen = new Set<string>();
  file.data.results.forEach((r, i) => {
    let where = `results[${i}]`;
    if (!isDict(r)) {
      problems.push(`${where}: not an object`);
      return;
    }
    const h = r.handle;
    where = `${where} (${pyStr(h)})`;
    // a handle that is not a str cannot be a known handle (Python crashes on an unhashable one; here it is reported)
    if (typeof h !== 'string' || !h || !known.has(h)) return void problems.push(`${where}: unknown handle`);
    if (seen.has(h)) return void problems.push(`${where}: handle listed twice`);
    seen.add(h);
    if (!isDict(r.checks)) return void problems.push(`${where}: 'checks' missing`);
    const cc = validChecks(where, r.checks, problems);
    const overall = r.overall;
    if (!isGrade(overall)) problems.push(`${where}: overall must be one of ${GRADE_LIST}`);
    else if (Object.keys(cc).length === CHECK_KEYS.length && overall !== overallOf(cc)) {
      problems.push(`${where}: overall is ${overall} but the checks give ${overallOf(cc)}`);
    }
    let obs: unknown = pyTruthy(r.observations) ? r.observations : {};
    if (!isDict(obs) || Object.keys(obs).some((k) => !(OBSERVATION_KEYS as readonly string[]).includes(k))) {
      problems.push(`${where}: observations may only hold ${OBSERVATION_KEYS.join(', ')}`);
      obs = {};
    }
    const summary = textOf(r.summary);
    if (overall !== PASS && !summary) problems.push(`${where}: summary is required when overall is not PASS`);
    const o = obs as Record<string, unknown>;
    clean.push({
      handle: h, sku: pyTruthy(r.sku) ? r.sku : '', status: overall as Grade, checks: cc,
      observations: Object.fromEntries(OBSERVATION_KEYS.map((k) => [k, o[k] ?? null])), summary, fingerprint: r.fingerprint ?? null,
    });
  });
  if (problems.length) throw new ImportProblem(`results.json has problems, nothing was imported:\n  ${problems.join('\n  ')}`);
  return clean;
}
