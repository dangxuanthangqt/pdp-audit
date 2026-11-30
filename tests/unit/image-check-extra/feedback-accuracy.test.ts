// "Đúng/Sai" on each AI check: stored on the image check with the prompt version that graded it, changeable and
// removable for the current result, kept as history when the product is checked again; accuracy per prompt version.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { currentFeedback, feedbackAccuracy, FeedbackProblem, setFeedback } from '@/lib/image-check/feedback';
import { importResults } from '@/lib/image-check/import';
import { seedWeb } from '../../helpers/builders';
import { exec, tmpPathFixture } from '../../helpers/memory-db';
import { result } from '../image-check/image-check-test-setup';

const tmp = tmpPathFixture();

async function setup() {
  const dir = tmp.tmpPath();
  const h = tmp.connect(path.join(dir, 't.db'));
  seedWeb(h);
  const batch = path.join(dir, 'xmas');
  fs.mkdirSync(path.join(batch, 'results'), { recursive: true });
  const importAs = async (promptVersion: string, checkedAt: string, results: unknown[]) => {
    fs.writeFileSync(path.join(batch, 'manifest.json'), JSON.stringify({ prompt_version: promptVersion, products: [] }));
    const p = path.join(batch, 'results', `${checkedAt.replace(/:/g, '')}.json`);
    fs.writeFileSync(p, JSON.stringify({ checked_at: checkedAt, results }));
    await importResults(h, p);
  };
  await importAs('v1-aaaa', '2026-12-01T09:00:00', [await result('penguin', 'LP16001'), await result('moose', 'LP16002')]);
  return { h, importAs };
}

describe('image check feedback', () => {
  it('records a verdict per check with the prompt version, lets it change and be removed', async () => {
    const { h } = await setup();
    setFeedback(h, { handle: 'penguin', checkKey: 'subject_match', verdict: 'correct' }, '2026-12-01T10:00:00');
    const fb = setFeedback(h, { handle: 'penguin', checkKey: 'cover_text_match', verdict: 'incorrect', note: 'Cover says Joy' }, '2026-12-01T10:01:00');
    expect(fb).toEqual({
      handle: 'penguin', prompt_version: 'v1-aaaa', checked_at: '2026-12-01T09:00:00',
      feedback: {
        subject_match: { verdict: 'correct', note: null, at: '2026-12-01T10:00:00' },
        cover_text_match: { verdict: 'incorrect', note: 'Cover says Joy', at: '2026-12-01T10:01:00' },
      },
    });
    setFeedback(h, { handle: 'penguin', checkKey: 'subject_match', verdict: 'incorrect' }, '2026-12-01T10:02:00');
    const cleared = setFeedback(h, { handle: 'penguin', checkKey: 'cover_text_match', verdict: null }, '2026-12-01T10:03:00');
    expect(cleared.feedback).toEqual({ subject_match: { verdict: 'incorrect', note: null, at: '2026-12-01T10:02:00' } });
    expect(currentFeedback(h, 'penguin')).toEqual(cleared);
  });

  it('refuses an unknown check key and a product without an image check', async () => {
    const { h } = await setup();
    expect(() => setFeedback(h, { handle: 'penguin', checkKey: 'colour', verdict: 'correct' })).toThrow(FeedbackProblem);
    expect(() => setFeedback(h, { handle: 'tree', checkKey: 'subject_match', verdict: 'correct' })).toThrow(/tree has no image check/);
    try {
      setFeedback(h, { handle: 'tree', checkKey: 'subject_match', verdict: 'correct' });
    } catch (e) {
      expect((e as FeedbackProblem).status).toBe(404);
    }
    expect(currentFeedback(h, 'tree')).toBeNull();
  });

  it('a new check of the product starts with no feedback; the old verdicts still count for their prompt version', async () => {
    const { h, importAs } = await setup();
    setFeedback(h, { handle: 'penguin', checkKey: 'subject_match', verdict: 'correct' });
    setFeedback(h, { handle: 'penguin', checkKey: 'wrong_images', verdict: 'incorrect' });
    setFeedback(h, { handle: 'moose', checkKey: 'subject_match', verdict: 'correct' });
    await importAs('v2-bbbb', '2026-12-02T09:00:00', [await result('penguin', 'LP16001')]);
    expect(currentFeedback(h, 'penguin')).toMatchObject({ prompt_version: 'v2-bbbb', feedback: {} });
    setFeedback(h, { handle: 'penguin', checkKey: 'subject_match', verdict: 'incorrect' });
    exec(h, "INSERT INTO image_checks(handle, result, checked_at, prompt_version, feedback) VALUES('tree', '{}', 'x', NULL, 'not a list')");
    expect(feedbackAccuracy(h)).toEqual([
      { prompt_version: 'v1-aaaa', judged: 3, correct: 2, incorrect: 1, accuracy: 2 / 3,
        by_check: { subject_match: { correct: 2, incorrect: 0 }, wrong_images: { correct: 0, incorrect: 1 } } },
      { prompt_version: 'v2-bbbb', judged: 1, correct: 0, incorrect: 1, accuracy: 0, by_check: { subject_match: { correct: 0, incorrect: 1 } } },
    ]);
  });
});
