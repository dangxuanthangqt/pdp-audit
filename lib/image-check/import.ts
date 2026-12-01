// Python `import_results`: validate a results file as a whole, then upsert one `image_checks` row per result in one
// transaction. The fingerprint is the result's own, else the batch manifest's, else computed from the product now;
// the prompt version is the manifest's. A batch import reads several files and stores all of them or none.

import fs from 'node:fs';
import path from 'node:path';
import type { DbHandle } from '@/lib/db/client';
import { imageChecks } from '@/lib/db/schema';
import { nowIso } from '@/lib/db/time';
import { pyStr, pyTruthy } from '@/lib/py-compat/py-repr';
import { productRow } from '@/lib/scan/product-store';
import { contentFingerprint } from './fingerprint';
import { MANIFEST_FILE, RESULTS_DIR } from './queue-paths';
import { GRADES, type CleanResult, type Grade, type ResultsFile } from './results-schema';
import { ImportProblem, knownHandles, validateResults } from './validate';

export { ImportProblem } from './validate';

/** The file is not JSON (Python json.loads / OSError → "Could not read <path>: …"). */
export class ResultsFileUnreadable extends Error {
  constructor(file: string, cause: unknown) {
    super(`Could not read ${file}: ${cause instanceof Error ? cause.message : String(cause)}`);
    this.name = 'ResultsFileUnreadable';
  }
}

export type GradeCounts = Record<Grade, number>;
export interface ImportSummary {
  imported: number;
  counts: GradeCounts;
  collection: unknown;
  /** The FAIL and MANUAL results, as stored. */
  issues: CleanResult[];
  /** NEW: the prompt version written with these rows (the manifest's), null when there was no manifest. */
  prompt_version: string | null;
}

interface ManifestInfo {
  fingerprints: Map<string, unknown>;
  promptVersion: string | null;
}

/** The batch manifest next to the file, or one folder up for a file in `results/` (the app's batch layout). */
function readManifest(file: string): ManifestInfo {
  const dir = path.dirname(file);
  const candidates = [path.join(dir, MANIFEST_FILE)];
  if (path.basename(dir) === RESULTS_DIR) candidates.push(path.join(path.dirname(dir), MANIFEST_FILE));
  const found = candidates.find((p) => fs.existsSync(p));
  const none: ManifestInfo = { fingerprints: new Map(), promptVersion: null };
  if (!found) return none;
  try {
    const m = JSON.parse(fs.readFileSync(found, 'utf8')) as { products: { handle: string; fingerprint?: unknown }[]; prompt_version?: unknown };
    const fingerprints = new Map(m.products.map((e) => [e.handle, e.fingerprint ?? null] as const));
    return { fingerprints, promptVersion: typeof m.prompt_version === 'string' ? m.prompt_version : null };
  } catch {
    return none; // Python: (ValueError, KeyError, TypeError) → no fingerprints from the manifest
  }
}

/** A results file read and validated, not stored yet. */
export interface PreparedImport {
  file: string;
  payload: ResultsFile;
  results: CleanResult[];
  manifest: ManifestInfo;
}

function readPayload(file: string): unknown {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    throw new ResultsFileUnreadable(file, e);
  }
}

/** Read and validate one file (ImportProblem / ResultsFileUnreadable); nothing is written. */
export function prepareImport(h: DbHandle, file: string, known: ReadonlySet<string> = knownHandles(h)): PreparedImport {
  const payload = readPayload(file);
  const results = validateResults(known, payload);
  return { file, payload: payload as ResultsFile, results, manifest: readManifest(file) };
}

/** Store prepared files in one transaction (upsert by handle; `feedback` is left as it is). */
export function storeImports(h: DbHandle, prepared: PreparedImport[], opts: { modelNote?: string | null } = {}): ImportSummary {
  const counts = Object.fromEntries(GRADES.map((g) => [g, 0])) as GradeCounts;
  const all: CleanResult[] = [];
  let promptVersion: string | null = null;
  // IMMEDIATE: the write lock is taken at the start, so a web write waits for the import (busy_timeout) rather than
  // the import failing with SQLITE_BUSY_SNAPSHOT after it read a product.
  h.db.transaction((tx) => {
    for (const { payload, results, manifest } of prepared) {
      const checkedAt = pyTruthy(payload.checked_at) ? pyStr(payload.checked_at) : nowIso();
      const note = opts.modelNote || (pyTruthy(payload.model) ? pyStr(payload.model) : '') || 'Claude Code';
      promptVersion = manifest.promptVersion ?? promptVersion;
      for (const r of results) {
        if (!pyTruthy(r.fingerprint)) {
          let fp = manifest.fingerprints.get(r.handle) ?? null;
          if (fp === null) {
            const prod = productRow(h, r.handle);
            fp = prod ? contentFingerprint(prod) : null;
          }
          r.fingerprint = fp;
        }
        r.collection = payload.collection ?? null;
        const values = {
          result: r, checkedAt, modelNote: note, promptVersion: manifest.promptVersion,
          fingerprint: typeof r.fingerprint === 'string' ? r.fingerprint : null,
        };
        tx.insert(imageChecks).values({ handle: r.handle, ...values }).onConflictDoUpdate({ target: imageChecks.handle, set: values }).run();
        counts[r.status] += 1;
        all.push(r);
      }
    }
  }, { behavior: 'immediate' });
  return { imported: all.length, counts, collection: prepared.at(-1)?.payload.collection ?? null, issues: all.filter((r) => r.status !== 'PASS'), prompt_version: promptVersion };
}

/** `import_results(conn, path)`: one file, all of it or nothing. */
export async function importResults(h: DbHandle, file: string, opts: { modelNote?: string | null } = {}): Promise<ImportSummary> {
  return storeImports(h, [prepareImport(h, file)], opts);
}

/**
 * Several files (a batch's `results/*.json`): every file is validated first; any problem in any file stores nothing
 * and lists every problem, under the file's name when there are several (one file: Python's message as is). Later
 * files win for a handle listed in two of them.
 */
export function importFiles(h: DbHandle, files: readonly string[], names: readonly string[] = files, opts: { modelNote?: string | null } = {}): ImportSummary {
  const known = knownHandles(h);
  const prepared: PreparedImport[] = [];
  const problems: string[] = [];
  files.forEach((file, i) => {
    try {
      prepared.push(prepareImport(h, file, known));
    } catch (e) {
      if (!(e instanceof ImportProblem || e instanceof ResultsFileUnreadable)) throw e;
      problems.push(files.length > 1 ? `${names[i] ?? file}: ${e.message}` : e.message);
    }
  });
  if (problems.length) throw new ImportProblem(problems.join('\n'));
  return storeImports(h, prepared, opts);
}
