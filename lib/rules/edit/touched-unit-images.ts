// The units a change touched, as they are STORED (rule-rows-mapping.ts, before upgrade): `before` and `after` of an
// applied draft. An undo puts the before images back and refuses when a unit is no longer as the after image says.
// `null` = the unit does not exist (a product type added by the change before, removed by it after).

import { z } from 'zod';
import type { DbHandle } from '@/lib/db/client';
import { readStoredUnits } from '../history/rule-rows-mapping';
import { diffRuleValues } from '../history/rule-value-diff';

export interface UnitImage {
  readonly payload: unknown;
  readonly schemaVersion: number;
}
export type UnitImages = Readonly<Record<string, UnitImage | null>>;

const Images = z.record(z.string(), z.nullable(z.object({ payload: z.unknown(), schemaVersion: z.number().int() })));

/** The stored form of each unit in `units` (call it inside the writing transaction). */
export function readUnitImages(h: Pick<DbHandle, 'db'>, units: readonly string[]): UnitImages {
  const stored = new Map(readStoredUnits(h).map((s) => [s.unit, s]));
  const out: Record<string, UnitImage | null> = {};
  for (const unit of units) {
    const s = stored.get(unit);
    // A row that cannot be read is no image: `null` would mean "does not exist" and an undo would delete it.
    if (s && s.issues.length) throw new Error(`the stored unit ${unit} cannot be read: ${s.issues.map((i) => i.message).join('; ')}`);
    out[unit] = s ? { payload: s.payload, schemaVersion: s.schemaVersion } : null;
  }
  return out;
}

export const unitImagesJson = (images: UnitImages): string => JSON.stringify(images);

/** null when the text is not a set of images. */
export function parseUnitImages(text: string | null): UnitImages | null {
  if (text === null) return null;
  try {
    const parsed = Images.safeParse(JSON.parse(text));
    return parsed.success ? (parsed.data as UnitImages) : null;
  } catch {
    return null;
  }
}

/** Do two images hold the same unit (same presence, same payload)? */
export const sameImage = (a: UnitImage | null | undefined, b: UnitImage | null | undefined): boolean =>
  !a || !b ? !a === !b : diffRuleValues(a.payload, b.payload).length === 0;
