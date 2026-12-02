// What the "try it" route accepts, per shared group: only the parts the answer needs, every list and text bounded, no extra key
// (a file path sent by the caller is refused as an extra key, not ignored).

import { z } from 'zod';

const Word = z.string().min(1).max(200);
const Occasion = z.strictObject({ keywords: z.array(Word).max(200), exclude_keywords: z.array(Word).max(200) });

export const SeasonsTryBody = z.strictObject({
  occasion: Occasion,
  others: z.array(z.strictObject({ name: z.string().max(200), keywords: Occasion.shape.keywords, exclude_keywords: Occasion.shape.exclude_keywords })).max(100),
});
export const CollectionChildrenTryBody = z.strictObject({
  parents: z.array(z.strictObject({ parent: Word, children: z.array(Word).max(500) })).max(500),
});
export const OdooColumnsTryBody = z.strictObject({
  columns: z.array(z.strictObject({ field: z.string().min(1).max(100), header: z.string().max(300) })).max(100),
});

export const TRY_UNITS = ['seasons', 'collection-children', 'odoo-columns'] as const;
export type TryUnit = (typeof TRY_UNITS)[number];
