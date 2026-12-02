// UI-text fixes row 19 (docs/decisions/python-deviations.md entry 18): the rule sentences of the image row and the
// season_gap row end where Python's ended before the file path they used to carry.
import { describe, expect, it } from 'vitest';
import { IMAGE_RULE_TEXT, imageRowFrom } from '@/lib/views/image-row';
import { seasonGapRow } from '@/lib/views/product-view';

describe('rule sentences shown in the check table and the Excel export', () => {
  it('image_desc: the sentence without a path, on every kind of row', () => {
    expect(IMAGE_RULE_TEXT).toBe('Images match the title, description, Cover/Inside and configuration');
    expect(imageRowFrom(null, null, null, new Set()).rule_text).toBe(IMAGE_RULE_TEXT);
  });

  it('season_gap: the sentence without a path', () => {
    expect(seasonGapRow('Christmas').rule_text).toBe('Odoo occasion is this season, but the product is in none of its collections');
  });
});
