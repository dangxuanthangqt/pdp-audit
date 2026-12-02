// The code ("mã hồ sơ", slug) of a profile, worked out as the configuration is typed, with the same function as the rules.
// The server has no "add only" mode: a new profile whose code exists replaces that profile (merge by unit key), and a
// rename is "delete the old unit, add the new one". So the form must know the codes of the profiles that exist.

import { productTypeSlug } from '@/lib/rules/standard/product-type-slug';

export interface ExistingProfile {
  slug: string;
  configuration: string;
}
export type SlugState =
  | { kind: 'empty'; slug: '' }
  | { kind: 'free'; slug: string }
  | { kind: 'same'; slug: string }
  | { kind: 'renamed'; slug: string; from: string }
  | { kind: 'taken'; slug: string; takenBy: string };

export const slugOf = productTypeSlug;

interface Where {
  mode: 'new' | 'edit';
  /** The code the profile has now (edit only). */
  originalSlug: string | null;
}

export function slugState({ mode, originalSlug, configuration, existing }: Where & { configuration: string; existing: readonly ExistingProfile[] }): SlugState {
  const slug = slugOf(configuration);
  if (slug === '') return { kind: 'empty', slug: '' };
  if (mode === 'edit' && slug === originalSlug) return { kind: 'same', slug };
  const other = existing.find((p) => p.slug === slug);
  if (other) return { kind: 'taken', slug, takenBy: other.configuration };
  return mode === 'edit' && originalSlug !== null ? { kind: 'renamed', slug, from: originalSlug } : { kind: 'free', slug };
}

/** The unit a change is sent under: an edit keeps the profile's current code (a rename sends the new value under the old unit), a new profile uses its own. */
export function unitToSend({ mode, originalSlug }: Where, slug: string): string {
  return `product-types/${mode === 'edit' && originalSlug !== null ? originalSlug : slug}`;
}
