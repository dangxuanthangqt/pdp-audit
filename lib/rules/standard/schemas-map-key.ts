// Key of the maps the model keeps as JSON objects (`pattern_sets`, `variants`, `by_variant_keyword`): order is not
// meaningful there, but JavaScript (and every JSON round trip) moves integer-like keys first, and an empty key matches
// everywhere once it becomes a pattern. Both are refused, with the key in the issue path.

import { z } from 'zod';

export const MapKey = z
  .string()
  .min(1, 'a key may not be empty')
  .refine((k) => !/^(0|[1-9]\d*)$/.test(k), 'a key may not be a plain number (JSON moves those first)');
