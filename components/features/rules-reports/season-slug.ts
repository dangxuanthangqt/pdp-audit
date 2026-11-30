/** Python `seasons.slug(occasion)`: lower case, apostrophes removed, runs of [a-z0-9] joined by "-". */
export const seasonSlug = (occasion: string): string =>
  (occasion.toLowerCase().replaceAll('’', '').replaceAll("'", '').match(/[a-z0-9]+/g) ?? []).join('-');
