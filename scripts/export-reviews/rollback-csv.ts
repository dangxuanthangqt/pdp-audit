// Rollback aid: what Vi decided in the app (reviews, Done, image feedback) as tables, so they can be re-entered in
// the Python tool after a rollback. Reads only. Timestamps are the app's local naive `YYYY-MM-DDTHH:MM:SS` strings, so
// "since" is a plain string comparison, as everywhere else in the app.

import type { Database } from 'better-sqlite3';

export type Cell = string | number | null;
export interface Table {
  header: string[];
  rows: Cell[][];
}

export interface RollbackExport {
  reviews: Table;
  signoffs: Table;
  imageFeedback: Table;
}

/** `YYYY-MM-DD`, `YYYY-MM-DDTHH:MM` or `YYYY-MM-DDTHH:MM:SS` (local time, like the stored timestamps). */
export const SINCE_FORMAT = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2})?)?$/;

/** The handle(s) and title of a product key (`sku || handle`, an empty SKU counts as missing). */
const PRODUCT_OF_KEY = (key: string) => `
  (SELECT group_concat(p.handle, ' ') FROM products p WHERE COALESCE(NULLIF(p.sku, ''), p.handle) = ${key}) AS handle,
  (SELECT p.title FROM products p WHERE COALESCE(NULLIF(p.sku, ''), p.handle) = ${key} ORDER BY p.handle LIMIT 1) AS title`;

function feedbackRows(sqlite: Database, since: string | null): Cell[][] {
  const rows: Cell[][] = [];
  const stored = sqlite.prepare('SELECT handle, feedback FROM image_checks WHERE feedback IS NOT NULL ORDER BY handle').all() as {
    handle: string;
    feedback: string;
  }[];
  for (const { handle, feedback } of stored) {
    let entries: unknown;
    try {
      entries = JSON.parse(feedback);
    } catch {
      continue; // a hand-edited cell: nothing to export, never fatal
    }
    if (!Array.isArray(entries)) continue;
    for (const e of entries as Record<string, unknown>[]) {
      if (typeof e?.check_key !== 'string' || typeof e.verdict !== 'string' || typeof e.at !== 'string') continue;
      if (since !== null && e.at < since) continue;
      const text = (v: unknown): Cell => (typeof v === 'string' ? v : null);
      rows.push([handle, e.check_key, e.verdict, text(e.note), text(e.prompt_version), text(e.result_checked_at), e.at]);
    }
  }
  return rows.sort((a, b) => String(a[6]).localeCompare(String(b[6])));
}

/** Everything (since = null) or only what was written at or after `since`. */
export function readRollbackExport(sqlite: Database, since: string | null): RollbackExport {
  const reviewHeader = ['product_key', 'handle', 'title', 'check_item', 'review_status', 'note', 'status_at_review', 'rule_wrong', 'reviewer', 'updated_at'];
  const reviews = sqlite
    .prepare(`SELECT r.product_key, ${PRODUCT_OF_KEY('r.product_key')}, r.check_item, r.review_status, r.note, r.status_at_review,
        r.rule_wrong, r.reviewer, r.updated_at
      FROM reviews r WHERE ? IS NULL OR r.updated_at >= ? ORDER BY r.updated_at, r.product_key, r.check_item`)
    .raw()
    .all(since, since) as Cell[][];
  const signoffHeader = ['product_key', 'handle', 'title', 'done_at', 'note', 'reopened_at', 'reopen_diff'];
  const signoffs = sqlite
    .prepare(`SELECT s.sku, ${PRODUCT_OF_KEY('s.sku')}, s.done_at, s.note, s.reopened_at, s.reopen_diff
      FROM signoffs s WHERE ? IS NULL OR s.done_at >= ? OR s.reopened_at >= ? ORDER BY s.done_at, s.sku`)
    .raw()
    .all(since, since, since) as Cell[][];
  const feedbackHeader = ['handle', 'check_key', 'verdict', 'note', 'prompt_version', 'result_checked_at', 'at'];
  return {
    reviews: { header: reviewHeader, rows: reviews },
    signoffs: { header: signoffHeader, rows: signoffs },
    imageFeedback: { header: feedbackHeader, rows: feedbackRows(sqlite, since) },
  };
}

/**
 * RFC 4180 CSV for Excel: UTF-8 BOM (Vietnamese notes), CRLF, quotes when needed. A cell starting with = + - @ tab or
 * CR gets a leading apostrophe so Excel shows it as text instead of running it as a formula (OWASP CSV injection).
 */
export function csvTable(header: string[], rows: Cell[][]): string {
  const cell = (v: Cell): string => {
    if (v === null) return '';
    let s = String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return `﻿${[header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
}
