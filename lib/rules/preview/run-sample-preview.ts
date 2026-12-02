// The live preview of a profile while it is typed (plan 261202-2229 phase 03): the typed value goes through the one
// validation pipeline (prepareRuleChange, nothing stored), then the REAL checkers run on a few products of the profile's
// configuration, once under the rules as they are and once under the rules with the typed value. Both sets of checkers
// are built by `buildCheckers` from the WHOLE catalog (peer groups and the name index span every product, not the sample),
// so a row says exactly what the full check run will say for that product once the change is applied. Reads the database,
// writes nothing, queues no job. Throws the version conflict of the draft routes when the rules moved since `baseVersion`.
// A product signed off as Done is named (`done`): the full check run does not re-check it by itself, as the impact says.

import { buildCheckers, type Checkers } from '@/lib/checks/context';
import type { CheckResult } from '@/lib/checks/model';
import { checkProduct } from '@/lib/checks/runner';
import type { DbHandle } from '@/lib/db/client';
import { productKey, type ProductRecord } from '@/lib/domain/product';
import { activeDoneKeys } from '@/lib/signoff/done';
import { checkRulesOf } from '../edit/draft-impact';
import { MISSING } from '../edit/impact-summary';
import { prepareRuleChange } from '../edit/prepare-rule-change';
import { loadRulesBase, type EditDeps } from '../edit/read-rules-base';
import { versionConflict } from '../edit/rule-draft-errors';
import { productTypeUnitKey, type RuleIssue } from '../rule-issue';
import { RuleUnitError } from '../rule-unit-error';
import { productTypeSlug } from '../standard/product-type-slug';
import type { StandardRuleData } from '../standard/standard-rule-data';
import { previewBase } from './preview-checkers-cache';
import { PREVIEW_SAMPLE_SIZE, samplePreviewProducts } from './sample-preview-products';

export interface PreviewRequest {
  /** `product-types/<slug>`: the profile's unit (its old key when the configuration is renamed). */
  readonly unit: string;
  readonly value: unknown;
  /** The rules version the form was opened on. */
  readonly baseVersion: number;
}

export interface PreviewResult {
  readonly status: string;
  readonly reason: string;
}

export interface PreviewRow {
  readonly handle: string;
  readonly title: string | null;
  readonly item: string;
  readonly before: PreviewResult;
  readonly after: PreviewResult;
}

export type PreviewOutcome =
  | { readonly kind: 'issues'; readonly issues: readonly RuleIssue[] }
  | {
      readonly kind: 'rows';
      readonly rows: readonly PreviewRow[];
      readonly sampled: number;
      readonly total: number;
      /** Handles of the sampled products signed off as Done. */
      readonly done: readonly string[];
    };

export interface PreviewOptions {
  readonly deps?: EditDeps;
  readonly sampleSize?: number;
}

/** An item one side does not produce reads MISSING (the impact summary's word for it), never silently equal. */
const resultOf = (r: CheckResult | undefined): PreviewResult => (r ? { status: r.status, reason: r.reason } : { status: MISSING, reason: '' });

/** Every check item of each product, in the checkers' order: its result under the rules as they are and under the typed value. */
export function previewRows(sample: readonly ProductRecord[], current: Checkers, next: Checkers): PreviewRow[] {
  return sample.flatMap((p) => {
    const before = new Map(checkProduct(current, p).map((r) => [r.check_item, r]));
    const after = new Map(checkProduct(next, p).map((r) => [r.check_item, r]));
    const items = new Set([...before.keys(), ...after.keys()]);
    return [...items].map((item) => ({ handle: p.handle, title: p.title, item, before: resultOf(before.get(item)), after: resultOf(after.get(item)) }));
  });
}

/** The configurations the profile governs before and after the change: a renamed one shows the products it leaves and those it takes. */
function configurationsOf(data: StandardRuleData, unit: string, value: unknown): string[] {
  const before = data.productTypes.find((p) => productTypeUnitKey(productTypeSlug(p.configuration)) === unit)?.configuration;
  const after = (value as { configuration?: unknown }).configuration;
  return [...new Set([before, after].filter((c): c is string => typeof c === 'string'))];
}

export function runSamplePreview(h: DbHandle, request: PreviewRequest, opts: PreviewOptions = {}): PreviewOutcome {
  const base = loadRulesBase(h, opts.deps);
  if (request.baseVersion !== base.version) throw versionConflict(request.baseVersion, base.version);
  const change = { kind: 'unit', unit: request.unit, value: request.value } as const;
  const prepared = prepareRuleChange(base.set, change, opts.deps?.schema ? { schema: opts.deps.schema } : {});
  if (!prepared.canApply || !prepared.candidate) return { kind: 'issues', issues: prepared.blocking };
  let candidate;
  try {
    candidate = checkRulesOf(prepared.candidate);
  } catch (err) {
    if (err instanceof RuleUnitError) return { kind: 'issues', issues: err.issues };
    throw err;
  }
  const sample = samplePreviewProducts(h, configurationsOf(base.set.data, request.unit, request.value), opts.sampleSize ?? PREVIEW_SAMPLE_SIZE);
  if (sample.products.length === 0) return { kind: 'rows', rows: [], sampled: 0, total: sample.total, done: [] };
  const { input, current, spell } = previewBase(h, base);
  // Nothing changed (the page just opened): the rules are the same, so are their checkers.
  const next = prepared.diff.length === 0 ? current : buildCheckers(input, candidate, spell);
  const doneKeys = activeDoneKeys(h.db);
  const done = sample.products.filter((p) => doneKeys.has(productKey(p))).map((p) => p.handle);
  return { kind: 'rows', rows: previewRows(sample.products, current, next), sampled: sample.products.length, total: sample.total, done };
}
