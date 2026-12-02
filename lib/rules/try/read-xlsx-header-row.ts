// The first row of the first worksheet of an .xlsx, read from the start of the sheet part only: the workbook is never unpacked
// (lib/sources/odoo-rows.ts readFirstSheet does that and is for the worker: ~800 MB and ~2 s for a real export, which a route
// handler must not spend). Same cells as readFirstSheet gives for that row, so lib/sources mapColumns can judge it unchanged.
// The archive guard runs first, so a hostile upload is bounded exactly as for the loader.

import type { OdooCell } from '@/lib/sources/odoo-clean';
import { OdooFileUnreadable } from '@/lib/sources/odoo-source';
import { guardXlsxArchive, XlsxArchiveRejected } from '@/lib/sources/xlsx-archive-guard';
import { readPartText, readZipParts, type ZipPart } from './xlsx-zip-reader';

const SMALL_PART_BYTES = 1024 * 1024;
const SHEET_HEAD_BYTES = 4 * 1024 * 1024;
const SHARED_STRINGS_BYTES = 16 * 1024 * 1024;

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unescapeXml = (s: string): string =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => (e[0] === '#' ? String.fromCodePoint(e[1]!.toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : (ENTITIES[e] ?? m)));

const attr = (tag: string, name: string): string | undefined => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];

/** The text of the first `limit` bytes of a part (or less, when `enough` says the text read so far is enough). */
async function partText(file: string, part: ZipPart, enough: (text: string) => boolean, limit: number): Promise<string> {
  let text = '';
  await readPartText(file, part, (chunk) => enough((text += chunk)), limit);
  return text;
}

/** `xl/worksheets/sheet1.xml`, or whatever the first `<sheet>` of the workbook points to. */
async function firstSheetPath(file: string, parts: Map<string, ZipPart>): Promise<string> {
  const read = (name: string) => (parts.has(name) ? partText(file, parts.get(name)!, () => false, SMALL_PART_BYTES) : Promise.resolve(''));
  const relId = attr(/<sheet\b[^>]*>/.exec(await read('xl/workbook.xml'))?.[0] ?? '', 'r:id');
  const rel = [...(await read('xl/_rels/workbook.xml.rels')).matchAll(/<Relationship\b[^>]*>/g)].map((m) => m[0]).find((tag) => attr(tag, 'Id') === relId);
  const target = rel === undefined ? undefined : attr(rel, 'Target');
  if (target === undefined) return 'xl/worksheets/sheet1.xml';
  return target.startsWith('/') ? target.slice(1) : `xl/${target}`;
}

/** The inner XML of the first `<row>` that holds a cell, or null (none yet / none at all). */
const firstRowWithCells = (xml: string): string | null => {
  for (const m of xml.matchAll(/<row\b[^>]*?(?<!\/)>([\s\S]*?)<\/row>/g)) if (m[1]!.includes('<c')) return m[1]!;
  return null;
};

interface RawCell { column: number; type: string; inner: string }

function cellsOf(row: string): RawCell[] {
  let next = 0;
  return [...row.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)].map((m) => {
    const ref = attr(m[1]!, 'r');
    const letters = /^[A-Z]+/.exec(ref ?? '')?.[0];
    const column = letters === undefined ? next : [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
    next = column + 1;
    return { column, type: attr(m[1]!, 't') ?? 'n', inner: m[2] ?? '' };
  });
}

/** The text of the `<t>` runs of an inline string or a shared string (phonetic hints left out). */
const runsText = (xml: string): string => [...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g)].map((m) => unescapeXml(m[1] ?? '')).join('');

/** The first `count` shared strings, read from the start of the table. */
async function sharedStrings(file: string, parts: Map<string, ZipPart>, count: number): Promise<string[]> {
  const part = parts.get('xl/sharedStrings.xml');
  if (part === undefined) return [];
  let found = 0;
  let scanned = 0;
  const text = await partText(file, part, (all) => {
    for (let i = all.indexOf('</si>', scanned); i !== -1; i = all.indexOf('</si>', scanned)) {
      found++;
      scanned = i + 5;
    }
    return found >= count;
  }, SHARED_STRINGS_BYTES);
  return [...text.matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map((m) => runsText(m[1] ?? ''));
}

function valueOf(cell: RawCell, strings: readonly string[]): OdooCell {
  const v = /<v>([\s\S]*?)<\/v>/.exec(cell.inner)?.[1];
  switch (cell.type) {
    case 's': return v === undefined ? null : (strings[Number(v)] ?? null);
    case 'inlineStr': return runsText(cell.inner);
    case 'b': return v === undefined ? null : v === '1';
    case 'str': case 'e': case 'd': return v === undefined ? null : unescapeXml(v);
    default: return v === undefined || v === '' ? null : Number(v);
  }
}

/**
 * The first row that has cells, as 0-based cells (an empty first sheet gives `[]`). Throws XlsxArchiveRejected for an archive the
 * guard refuses, OdooFileUnreadable for a file whose parts cannot be read.
 */
export async function readXlsxHeaderRow(file: string): Promise<OdooCell[]> {
  await guardXlsxArchive(file);
  try {
    const parts = await readZipParts(file);
    const sheet = parts.get(await firstSheetPath(file, parts));
    if (sheet === undefined) throw new Error('the first worksheet is not in the archive');
    const xml = await partText(file, sheet, (text) => firstRowWithCells(text) !== null || text.includes('</sheetData>'), SHEET_HEAD_BYTES);
    const cells = cellsOf(firstRowWithCells(xml) ?? '');
    const strings = await sharedStrings(file, parts, 1 + Math.max(-1, ...cells.filter((c) => c.type === 's').map((c) => Number(/<v>(\d+)<\/v>/.exec(c.inner)?.[1] ?? -1))));
    const row: OdooCell[] = [];
    for (const cell of cells) row[cell.column] = valueOf(cell, strings);
    return Array.from(row, (c) => c ?? null);
  } catch (e) {
    if (e instanceof XlsxArchiveRejected) throw e;
    throw new OdooFileUnreadable(file, e);
  }
}
