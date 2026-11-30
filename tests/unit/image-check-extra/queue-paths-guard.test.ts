// The import boundary: only files inside the AI queue are read. Traversal, absolute paths and symlinks that lead
// outside are refused; a batch folder imports its results/*.json in natural order.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { QueuePathRefused, resolveInQueue, resultsFilesIn, toQueueRelative } from '@/lib/image-check/queue-paths';
import { tmpPathFixture } from '../../helpers/memory-db';
import { canSymlink } from './symlink-support';

const tmp = tmpPathFixture();

function queue() {
  const base = tmp.tmpPath();
  const root = path.join(base, 'ai-queue');
  fs.mkdirSync(path.join(root, 'xmas', 'results'), { recursive: true });
  for (const n of ['part-10.json', 'part-2.json', 'part-1.json', 'notes.txt']) fs.writeFileSync(path.join(root, 'xmas', 'results', n), '{}');
  fs.writeFileSync(path.join(base, 'secret.json'), '{}');
  return { base, root };
}

describe('AI queue paths', () => {
  it('a batch folder imports results/*.json in natural order; a single .json file as itself', () => {
    const { root } = queue();
    const names = resultsFilesIn('xmas', root).map((f) => path.basename(f));
    expect(names).toEqual(['part-1.json', 'part-2.json', 'part-10.json']);
    expect(resultsFilesIn('xmas/results/part-2.json', root).map((f) => path.basename(f))).toEqual(['part-2.json']);
  });

  it.each(['../secret.json', 'xmas/../../secret.json', '/etc/passwd', 'C:/Windows/win.ini', 'xmas\\..\\..\\secret.json', 'a\0b'])(
    'refuses %j', (rel) => {
      const { root } = queue();
      expect(() => resolveInQueue(rel, root)).toThrow(QueuePathRefused);
    });

  it.skipIf(!canSymlink)('refuses a symlink inside the queue that points outside it, file or folder', () => {
    const { base, root } = queue();
    fs.symlinkSync(path.join(base, 'secret.json'), path.join(root, 'xmas', 'results', 'part-3.json'));
    expect(() => resultsFilesIn('xmas/results/part-3.json', root)).toThrow(/points outside the AI queue/);
    expect(() => resultsFilesIn('xmas', root)).toThrow(/points outside the AI queue/);
    fs.mkdirSync(path.join(base, 'elsewhere', 'results'), { recursive: true });
    fs.writeFileSync(path.join(base, 'elsewhere', 'results', 'r.json'), '{}');
    fs.symlinkSync(path.join(base, 'elsewhere'), path.join(root, 'linked'));
    expect(() => resultsFilesIn('linked', root)).toThrow(/points outside the AI queue/);
  });

  it('refuses a missing path, a folder without results and a file that is not .json', () => {
    const { root } = queue();
    fs.mkdirSync(path.join(root, 'empty'));
    expect(() => resultsFilesIn('nope', root)).toThrow(/Not found in the AI queue/);
    expect(() => resultsFilesIn('empty', root)).toThrow(/No results file in empty\/results\//);
    expect(() => resultsFilesIn('xmas/results/notes.txt', root)).toThrow(/Not a \.json results file/);
  });

  it('a path typed on the command line becomes queue-relative, or is refused outside the queue', () => {
    const { base, root } = queue();
    expect(toQueueRelative(path.join(root, 'xmas', 'results', 'part-1.json'), root)).toBe('xmas/results/part-1.json');
    expect(() => toQueueRelative(path.join(base, 'secret.json'), root)).toThrow(QueuePathRefused);
  });
});
