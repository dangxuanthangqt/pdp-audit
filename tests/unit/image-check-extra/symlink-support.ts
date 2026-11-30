// Whether this machine lets a test create symlinks (Windows without Developer Mode or admin rights refuses them). The
// symlink-escape tests are skipped there instead of failing for a reason unrelated to the code.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function probe(): boolean {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-symlink-'));
  try {
    fs.writeFileSync(path.join(dir, 'a'), '');
    fs.symlinkSync(path.join(dir, 'a'), path.join(dir, 'b'));
    return true;
  } catch {
    return false;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

export const canSymlink = probe();
