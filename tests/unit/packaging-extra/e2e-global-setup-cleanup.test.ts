// tests/e2e/support/global-setup.ts (reviewer S1): the temp run dir holds a copy of the golden database (product data)
// and the stub's private TLS key. A setup step that fails (seeding, build, start) must delete it, not only the teardown
// of a run that started. The heavy steps are replaced by fakes here; the directory handling is the real one.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ runDir: '', seedError: null as Error | null, buildError: null as Error | null, stubClosed: 0 }));

vi.mock('@/tests/e2e/support/seed-run-directory', () => ({
  PROJECT_ROOT: process.cwd(),
  seedRunDirectory: (runDir?: string) => {
    h.runDir = runDir ?? fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-e2e-'));
    fs.writeFileSync(path.join(h.runDir, 'stub-key.pem'), 'private key');
    if (h.seedError) throw h.seedError;
    return { runDir: h.runDir, tls: { key: Buffer.alloc(0), cert: Buffer.alloc(0), certFile: path.join(h.runDir, 'stub-cert.pem') } };
  },
}));
vi.mock('@/tests/e2e/support/network-stub-server', () => ({
  startNetworkStub: async () => ({ httpUrl: 'http://127.0.0.1:9', httpsUrl: 'https://127.0.0.1:9', requests: [], close: async () => void h.stubClosed++ }),
}));
vi.mock('@/tests/e2e/support/app-under-test-processes', () => ({
  appEnvironment: () => ({}),
  buildApp: () => {
    if (h.buildError) throw h.buildError;
  },
  startApp: async () => {
    throw new Error('the app is not started in this test');
  },
}));

const { default: globalSetup } = await import('@/tests/e2e/support/global-setup');

describe('E2E global setup: a failed setup leaves no run dir behind', () => {
  beforeEach(() => {
    Object.assign(h, { runDir: '', seedError: null, buildError: null, stubClosed: 0 });
    vi.stubEnv('E2E_SKIP_BUILD', '');
    vi.stubEnv('E2E_KEEP_RUN_DIR', '');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    if (h.runDir) fs.rmSync(h.runDir, { recursive: true, force: true });
  });

  it('the build fails: the stub is closed and the run dir (golden copy, private key) is deleted', async () => {
    h.buildError = new Error('next build failed');
    await expect(globalSetup()).rejects.toThrow('next build failed');
    expect(h.stubClosed).toBe(1);
    expect(h.runDir).not.toBe('');
    expect(fs.existsSync(h.runDir)).toBe(false);
  });

  it('seeding fails half-way (e.g. no openssl): the run dir is deleted', async () => {
    h.seedError = new Error('openssl could not create the certificate');
    await expect(globalSetup()).rejects.toThrow('openssl');
    expect(fs.existsSync(h.runDir)).toBe(false);
  });

  it('E2E_KEEP_RUN_DIR=1 keeps it for a look at the logs', async () => {
    vi.stubEnv('E2E_KEEP_RUN_DIR', '1');
    h.buildError = new Error('next build failed');
    await expect(globalSetup()).rejects.toThrow('next build failed');
    expect(fs.existsSync(path.join(h.runDir, 'stub-key.pem'))).toBe(true);
  });
});
