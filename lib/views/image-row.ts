// The "Image vs description" row of a product (Python `views._image_row`, `image_pending_handles`): PENDING when the
// product was never image-checked or its images / text changed since (content fingerprint), SKIPPED for
// configurations that are not audited, else the stored verdict.

import { eq, inArray, sql } from 'drizzle-orm';
import { isCheckStatus, MANUAL, PENDING, SKIPPED, type CheckStatus } from '@/lib/checks/model';
import type { AppDb, DbHandle } from '@/lib/db/client';
import { imageChecks, odooProducts, products } from '@/lib/db/schema';
import { currentSkipConfigurations, isSkippedConfiguration } from '@/lib/rules/skip-configurations';
import type { CheckProduct } from '@/lib/domain/product';
import { imageResultFromColumns, isImageStale, storedImageResult, type StoredImageResult } from '@/lib/signoff/image-staleness';

/** `image_desc.RULE_TEXT` without Python's trailing "(docs/IMAGE_DESC_CHECK.md)" (docs/decisions/python-deviations.md entry 18). */
export const IMAGE_RULE_TEXT = 'Images match the title, description, Cover/Inside and configuration';
/** `image_desc.CHECK_LABELS`: the six per-aspect verdicts of an image check, in Python order. */
export const IMAGE_CHECK_LABELS: Readonly<Record<string, string>> = {
  product_type_match: 'Product type', subject_match: 'Subject', cover_text_match: 'Cover text',
  inside_text_match: 'Inside text', feature_claims: 'Feature claims', wrong_images: 'Wrong images',
};

/** A row before the review fields are attached. */
export interface BaseRow {
  status: CheckStatus; reason: string; site_value: string; rule_text: string; basis: string[];
  detail: Record<string, unknown>; checked_at: string | null;
}

const statusOf = (res: StoredImageResult): CheckStatus => (isCheckStatus(res.status) ? res.status : MANUAL);
const textOf = (v: unknown): string => (v === null || v === undefined ? '' : String(v));

function imageDetail(res: StoredImageResult): Record<string, unknown> {
  const checks = res.checks !== null && typeof res.checks === 'object' && !Array.isArray(res.checks) ? (res.checks as Record<string, unknown>) : {};
  const imageChecksList = Object.entries(checks).filter(([k]) => k in IMAGE_CHECK_LABELS)
    .map(([k, c]) => ({ label: IMAGE_CHECK_LABELS[k], ...(c !== null && typeof c === 'object' ? c : {}) }));
  return { ...res, image_checks: imageChecksList };
}

/** `_image_row(conn, handle, collection, prod)`. */
export function imageRow(db: Pick<AppDb, 'select'>, handle: string, collection: string | null, prod: CheckProduct | null): BaseRow {
  const skip = currentSkipConfigurations();
  return imageRowFrom(prod && isSkippedConfiguration(prod.odoo?.product_configuration, skip) ? null : storedImageResult(db, handle), collection, prod, skip);
}

/** The status `_image_row` gives, without building its reason and detail (listing filters and counts). `skip`: the rules' skip list. */
export function imageStatusFrom(res: StoredImageResult | null, prod: CheckProduct | null, skip: ReadonlySet<string>): CheckStatus {
  if (prod && isSkippedConfiguration(prod.odoo?.product_configuration, skip)) return SKIPPED;
  if (res === null || (prod && isImageStale(res, prod))) return PENDING;
  return statusOf(res);
}

/** `_image_row` from the stored result already read (`res`: null = never image-checked; `skip`: the rules' skip list). */
export function imageRowFrom(res: StoredImageResult | null, collection: string | null, prod: CheckProduct | null, skip: ReadonlySet<string>): BaseRow {
  const hint = collection ? `/check-images ${collection}` : '/check-images <collection>';
  const base = { site_value: '', rule_text: IMAGE_RULE_TEXT, basis: [] as string[] };
  if (prod && isSkippedConfiguration(prod.odoo?.product_configuration, skip)) {
    const cfg = prod.odoo?.product_configuration ?? null;
    return { ...base, status: SKIPPED, reason: `Skipped – configuration '${cfg}' is not audited`, detail: {}, checked_at: null };
  }
  if (res === null) return { ...base, status: PENDING, reason: `Not checked yet – ask Claude Code: ${hint}`, detail: {}, checked_at: null };
  const detail = imageDetail(res);
  const checkedAt = res.checked_at ?? null;
  if (prod && isImageStale(res, prod)) {
    const was = res.status === undefined ? MANUAL : textOf(res.status);
    return {
      ...base, status: PENDING, detail: { ...detail, stale: true }, checked_at: checkedAt,
      reason: `Images or text changed since the image check on ${textOf(checkedAt).slice(0, 10)} (was ${was}) – ask Claude Code: ${hint}`,
    };
  }
  return { ...base, status: statusOf(res), reason: textOf(res.summary), detail, checked_at: checkedAt };
}

const CHUNK = 500;

/** `image_pending_handles(conn, handles)`: handles whose image check is missing or out of date (one query per 500). */
export function imagePendingHandles(h: DbHandle | Pick<AppDb, 'select'>, handles: Iterable<string>): Set<string> {
  const db = 'db' in h ? h.db : h;
  const all = [...new Set(handles)];
  const out = new Set<string>();
  const skip = currentSkipConfigurations();
  for (let i = 0; i < all.length; i += CHUNK) {
    const rows = db.select({
      handle: products.handle, sku: products.sku, title: products.title, description_text: products.descriptionText,
      cover_text: products.coverText, inside_text: products.insideText, image_urls: products.imageUrls,
      // the Odoo record's configuration, as Python product_row reads it (not the denormalised column)
      configuration: sql<string | null>`json_extract(${odooProducts.data}, '$.product_configuration')`, checked: imageChecks.handle, result: imageChecks.result,
      fingerprint: imageChecks.fingerprint, checkedAt: imageChecks.checkedAt,
    }).from(products).leftJoin(odooProducts, eq(odooProducts.sku, products.sku)).leftJoin(imageChecks, eq(imageChecks.handle, products.handle))
      .where(inArray(products.handle, all.slice(i, i + CHUNK))).all();
    for (const r of rows) {
      if (isSkippedConfiguration(r.configuration, skip)) continue;
      const odoo = r.sku && r.configuration !== null ? { product_configuration: r.configuration } : null;
      const prod: CheckProduct = { ...r, image_urls: r.image_urls ?? [], odoo };
      if (r.checked === null || isImageStale(imageResultFromColumns(r.result, r.fingerprint, r.checkedAt), prod)) out.add(r.handle);
    }
  }
  return out;
}
