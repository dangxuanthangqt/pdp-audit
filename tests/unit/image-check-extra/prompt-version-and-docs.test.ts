// The prompt version names the text that grades the images: the sub-agent prompt block of IMAGE_CHECK_NOTES.md plus
// the "What to check" and "Grading" sections of IMAGE_DESC_CHECK.md. Changing that text without a new PROMPT_VERSION
// fails here. The docs are Python's, verbatim apart from commands and paths: proven against the committed Python copy
// (docs/business-rules) and, where ../lovepop-pdp-audit sits next to this checkout, against the live Python notes.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PROMPT_VERSION } from '@/lib/image-check/prompt-version';

const ROOT = process.cwd();
const read = (p: string) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const PYTHON = path.join(ROOT, '..', 'lovepop-pdp-audit');

/** The fenced block under "### Sub-agent prompt". */
function promptBlock(notes: string): string {
  const m = /### Sub-agent prompt[^\n]*\n```\n([\s\S]*?)\n```/.exec(notes);
  if (!m) throw new Error('no sub-agent prompt block');
  return m[1]!;
}
/** From "## What to check" up to "## results.json schema". */
function gradingSections(rules: string): string {
  const start = rules.indexOf('## What to check');
  const end = rules.indexOf('## results.json schema');
  if (start < 0 || end < start) throw new Error('grading sections not found');
  return rules.slice(start, end);
}
/** Lines that differ between two texts of the same length in lines (pairs [python, port]). */
function changedLines(python: string, port: string): [string, string][] {
  const a = python.split('\n');
  const b = port.split('\n');
  expect(b.length).toBe(a.length);
  return a.flatMap((x, i) => (x === b[i] ? [] : [[x, b[i]!] as [string, string]]));
}

const NOTES = read(path.join(ROOT, 'docs', 'image-check', 'IMAGE_CHECK_NOTES.md'));
const RULES = read(path.join(ROOT, 'docs', 'image-check', 'IMAGE_DESC_CHECK.md'));

describe('prompt version', () => {
  it('is v<n>-<first 8 hex of sha256(prompt block + grading sections)>', () => {
    const hash = createHash('sha256').update(`${promptBlock(NOTES)}\n${gradingSections(RULES)}`, 'utf8').digest('hex').slice(0, 8);
    expect(PROMPT_VERSION, 'the image-check prompt changed: bump lib/image-check/prompt-version.ts to the next v<n>-<hash>')
      .toMatch(new RegExp(`^v\\d+-${hash}$`));
  });
});

describe('docs copied from Python', () => {
  it('IMAGE_DESC_CHECK.md: only the workflow commands and paths differ from the Python copy', () => {
    const python = read(path.join(ROOT, 'docs', 'business-rules', 'IMAGE_DESC_CHECK.md'));
    expect(gradingSections(RULES)).toBe(gradingSections(python));
    const changed = changedLines(python, RULES);
    expect(changed.map(([, port]) => port)).toEqual([
      '1. `npm run cli -- image-batch -c <handle> [--limit N] [--handle H …] [--recheck] [--bubbles]` (or "Chuẩn bị" on the web page)',
      '     `ai-queue/<collection>/images/<handle>/w600/01.jpg …`. Files already there are reused.',
      '   - Running notes for batches (state, sub-agent prompt, batch log): `docs/image-check/IMAGE_CHECK_NOTES.md`.',
      '3. `npm run cli -- image-import ai-queue/<collection>` (every `results/*.json` of the batch; or one file of it)',
      "taken from the batch's `manifest.json` when absent). Import is an upsert, so re-importing the growing file",
    ]);
    for (const [py] of changed) expect(py).toMatch(/python -m audit|data\/cache\/image_batches|docs\/IMAGE_CHECK_NOTES\.md|manifest\.json/);
  });

  it.skipIf(!fs.existsSync(path.join(PYTHON, 'docs', 'IMAGE_CHECK_NOTES.md')))('sub-agent prompt: only the lines with a path or command differ from Python', () => {
    const python = promptBlock(read(path.join(PYTHON, 'docs', 'IMAGE_CHECK_NOTES.md')));
    const changed = changedLines(python, promptBlock(NOTES));
    expect(changed).toHaveLength(5);
    for (const [py, port] of changed) {
      expect(py).toMatch(/lovepop-pdp-audit|data\\cache\\image_batches|docs\\IMAGE_DESC_CHECK\.md|audit\.bat/);
      expect(port).toMatch(/pdp-audit-web|ai-queue\/|docs\/image-check\/|npm run cli --/);
    }
  });
});
