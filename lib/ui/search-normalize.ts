/** Folds a string for search: case-insensitive, accent-insensitive, and Vietnamese `đ` matches `d`. */
export function normalizeForSearch(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd');
}

/** Options whose label contains the query once both are folded (see `normalizeForSearch`). Keeps source order; an empty query keeps all. */
export function filterOptions<T extends { label: string }>(options: readonly T[], query: string): readonly T[] {
  const needle = normalizeForSearch(query.trim());
  if (needle === '') return options;
  return options.filter((o) => normalizeForSearch(o.label).includes(needle));
}
