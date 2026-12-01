// Seed of one E2E run: a fresh temp folder holding the app database (a COPY of the golden Python audit.db, migrated with
// the cutover script), an empty AI queue and a self-signed certificate for the https CDN stub. The golden file is only
// read: it is hashed, then copied; the migration reads the copy.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { runPaths } from './run-info';

export const PROJECT_ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const MANIFEST = path.join(PROJECT_ROOT, 'tests', 'fixtures', 'golden', 'MANIFEST.json');

/** E2E_PYTHON_DB, else PARITY_PYTHON_DB: the golden snapshot the fixtures were exported from (sha256 in MANIFEST.json). */
function goldenDbPath(): string {
  const file = process.env.E2E_PYTHON_DB?.trim() || process.env.PARITY_PYTHON_DB?.trim();
  if (!file) {
    throw new Error('Set E2E_PYTHON_DB to the golden Python audit.db snapshot (the file of tests/fixtures/golden/MANIFEST.json ' +
      'source.audit_db). It is copied, never written.');
  }
  if (!fs.existsSync(file)) throw new Error(`E2E_PYTHON_DB does not exist: ${file}`);
  return path.resolve(file);
}

function assertGoldenSnapshot(file: string): void {
  const expected = (JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) as { source: { audit_db: { snapshot_sha256: string } } }).source.audit_db.snapshot_sha256;
  const actual = createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  if (actual !== expected) {
    throw new Error(`E2E_PYTHON_DB is not the golden snapshot (sha256 ${actual}, expected ${expected}): the specs rely on its data.`);
  }
}

/** The migration the cutover uses (`npm run db:migrate-python` = tsx scripts/migrate-from-python.ts), into the run dir. */
function migrateCopy(copy: string, dbFile: string, dataDir: string): void {
  const tsxCli = createRequire(import.meta.url).resolve('tsx/cli');
  execFileSync(process.execPath, [tsxCli, 'scripts/migrate-from-python.ts', '--from', copy, '--to', dbFile, '--no-http-cache'], {
    cwd: PROJECT_ROOT, env: { ...process.env, PDP_DATA_DIR: dataDir }, stdio: 'pipe',
  });
}

/** Self-signed certificate for 127.0.0.1 (CA:TRUE so NODE_EXTRA_CA_CERTS accepts it as its own anchor). Needs `openssl`. */
function makeTlsCertificate(runDir: string): { key: Buffer; cert: Buffer; certFile: string } {
  const keyFile = path.join(runDir, 'stub-key.pem');
  const certFile = path.join(runDir, 'stub-cert.pem');
  try {
    execFileSync('openssl', [
      'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', keyFile, '-out', certFile, '-days', '2', '-subj', '/CN=127.0.0.1',
      '-addext', 'subjectAltName=IP:127.0.0.1', '-addext', 'basicConstraints=critical,CA:TRUE',
    ], { stdio: 'pipe' });
  } catch (e) {
    throw new Error(`openssl could not create the certificate of the https CDN stub (is openssl on PATH?): ${e instanceof Error ? e.message : e}`);
  }
  return { key: fs.readFileSync(keyFile), cert: fs.readFileSync(certFile), certFile };
}

export interface SeededRun {
  runDir: string;
  tls: { key: Buffer; cert: Buffer; certFile: string };
}

export function seedRunDirectory(): SeededRun {
  const golden = goldenDbPath();
  assertGoldenSnapshot(golden);
  const runDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-e2e-'));
  const { dataDir, dbFile, queueDir } = runPaths(runDir);
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(queueDir, { recursive: true });
  const copy = path.join(runDir, 'python-audit-copy.db');
  fs.copyFileSync(golden, copy);
  migrateCopy(copy, dbFile, dataDir);
  return { runDir, tls: makeTlsCertificate(runDir) };
}
