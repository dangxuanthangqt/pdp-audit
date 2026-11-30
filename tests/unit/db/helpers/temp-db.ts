import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach } from 'vitest';
import { closeHandle, openDatabase, type DbHandle } from '@/lib/db/client';

/** Registers cleanup and returns a factory for throwaway on-disk databases. */
export function useTempDb() {
  const dirs: string[] = [];
  const handles: DbHandle[] = [];

  afterEach(() => {
    for (const h of handles.splice(0)) closeHandle(h);
    for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  return {
    newDir(): string {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-audit-test-'));
      dirs.push(dir);
      return dir;
    },
    /** Track a handle opened elsewhere so it is closed after the test. */
    adopt(handle: DbHandle): DbHandle {
      handles.push(handle);
      return handle;
    },
    open(file?: string): DbHandle {
      const target = file ?? path.join(this.newDir(), 'test.db');
      const handle = openDatabase(target);
      handles.push(handle);
      return handle;
    },
  };
}
