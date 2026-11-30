// Import beyond the ported tests: a batch's results/*.json are validated together and stored all or none; the
// manifest one folder up gives fingerprints and the prompt version; unknown top-level keys are ignored; a re-import
// keeps the reviewer's feedback; the exact Python message for a bad file.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { contentFingerprint } from '@/lib/image-check/fingerprint';
import { ImportProblem, importFiles, importResults } from '@/lib/image-check/import';
import { productRow } from '@/lib/scan/product-store';
import { seedWeb } from '../../helpers/builders';
import { all, exec, one, scalar, tmpPathFixture } from '../../helpers/memory-db';
import { result } from '../image-check/image-check-test-setup';

const tmp = tmpPathFixture();

function setup() {
  const dir = tmp.tmpPath();
  const h = tmp.connect(path.join(dir, 't.db'));
  seedWeb(h);
  const batch = path.join(dir, 'q', 'xmas');
  fs.mkdirSync(path.join(batch, 'results'), { recursive: true });
  const write = (name: string, results: unknown[], extra: Record<string, unknown> = {}) => {
    const p = path.join(batch, 'results', name);
    fs.writeFileSync(p, JSON.stringify({ collection: 'xmas', checked_at: '2026-12-01T09:00:00', ...extra, results }));
    return p;
  };
  const manifest = (products: { handle: string; fingerprint: string }[]) =>
    fs.writeFileSync(path.join(batch, 'manifest.json'), JSON.stringify({ collection: 'xmas', prompt_version: 'v7-test', future_key: 1, products }));
  return { h, batch, write, manifest };
}

describe('batch import', () => {
  it('stores every file of the batch in one go, later files winning; prompt version and fingerprints from the manifest', async () => {
    const { h, write, manifest } = setup();
    manifest([{ handle: 'penguin', fingerprint: 'from-manifest-01' }]);
    const a = write('part-1.json', [await result('penguin', 'LP16001'), await result('moose', 'LP16002')], { model: 'Claude Code subagent', note: 'ignored' });
    const fail = await result('moose', 'LP16002', 'FAIL', { subject_match: { status: 'FAIL', reason: 'A bear' } });
    const b = write('part-2.json', [fail]);
    const res = importFiles(h, [a, b]);
    expect(res).toMatchObject({ imported: 3, counts: { PASS: 2, FAIL: 1, MANUAL: 0 }, prompt_version: 'v7-test' });
    const rows = all(h, "SELECT handle, fingerprint, prompt_version, model_note, checked_at, json_extract(result, '$.status') AS st FROM image_checks ORDER BY handle");
    expect(rows).toEqual([
      { handle: 'moose', fingerprint: contentFingerprint(productRow(h, 'moose')!), prompt_version: 'v7-test', model_note: 'Claude Code', checked_at: '2026-12-01T09:00:00', st: 'FAIL' },
      { handle: 'penguin', fingerprint: 'from-manifest-01', prompt_version: 'v7-test', model_note: 'Claude Code subagent', checked_at: '2026-12-01T09:00:00', st: 'PASS' },
    ]);
  });

  it('one bad file stores nothing from any file and names the file of each problem', async () => {
    const { h, write } = setup();
    const good = write('part-1.json', [await result('penguin', 'LP16001')]);
    const bad = write('part-2.json', [await result('ghost', 'X')]);
    fs.writeFileSync(path.join(path.dirname(bad), 'part-3.json'), '{"results": [');
    const err = (() => { try { importFiles(h, [good, bad, path.join(path.dirname(bad), 'part-3.json')], ['p1', 'p2', 'p3']); } catch (e) { return e; } })();
    expect(err).toBeInstanceOf(ImportProblem);
    expect((err as Error).message).toMatch(/^p2: results\.json has problems, nothing was imported:\n {2}results\[0\] \(ghost\): unknown handle\np3: Could not read /);
    expect(scalar(h, 'SELECT COUNT(*) FROM image_checks')).toBe(0);
  });

  it("Python's exact message for a file with several problems; the fingerprint the result carries wins", async () => {
    const { h, write } = setup();
    const bad = write('r.json', [
      { ...(await result('penguin', 'LP16001')), checks: { subject_match: { status: 'PASS' }, extra_key: {} }, observations: { colour: 'red' } },
      'oops',
      { ...(await result('moose', 'LP16002')), handle: 'moose', overall: 'OK', summary: '  ' },
      { ...(await result('moose', 'LP16002')) },
    ]);
    await expect(importResults(h, bad)).rejects.toThrow(
      'results.json has problems, nothing was imported:\n' +
      "  results[0] (penguin): unknown check(s) ['extra_key']\n" +
      "  results[0] (penguin): missing check(s) ['cover_text_match', 'feature_claims', 'inside_text_match', 'product_type_match', 'wrong_images']\n" +
      '  results[0] (penguin): observations may only hold removable_badge, loooooong_size, ornament_type_seen\n' +
      '  results[1]: not an object\n' +
      '  results[2] (moose): overall must be one of PASS, FAIL, MANUAL\n' +
      '  results[2] (moose): summary is required when overall is not PASS\n' +
      '  results[3] (moose): handle listed twice');
    const ok = write('ok.json', [{ ...(await result('penguin', 'LP16001')), fingerprint: 'carried-by-result' }]);
    await importResults(h, ok);
    expect(one(h, "SELECT fingerprint FROM image_checks WHERE handle='penguin'")).toEqual({ fingerprint: 'carried-by-result' });
  });

  it('a re-import replaces the verdict but keeps the feedback column', async () => {
    const { h, write } = setup();
    await importResults(h, write('a.json', [await result('penguin', 'LP16001')]));
    exec(h, `UPDATE image_checks SET feedback='[{"check_key":"subject_match","verdict":"correct"}]' WHERE handle='penguin'`);
    const fail = await result('penguin', 'LP16001', 'MANUAL', { cover_text_match: { status: 'MANUAL', reason: 'too small' } });
    await importResults(h, write('b.json', [fail]));
    expect(one(h, "SELECT json_extract(result, '$.status') AS st, feedback FROM image_checks WHERE handle='penguin'"))
      .toEqual({ st: 'MANUAL', feedback: '[{"check_key":"subject_match","verdict":"correct"}]' });
  });
});
