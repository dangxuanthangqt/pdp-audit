// Issue units that are not a rule (`catalog/<ID>`): a problem of the whole catalog, and a problem of one catalog file
// before any rule could be read from it. Kept apart from `catalog/<ID>` so a consumer that resolves `catalog/<x>` to a
// rule never meets a file name or a set-level problem there.

/** A problem of the catalog as a whole (an item or a price method nobody describes, an unreadable folder). */
export const WHOLE_CATALOG_UNIT = 'catalog';

/** A problem of one file of `rules/catalog/` (syntax, not a list, an entry without a readable code; `path` = `[i]`). */
export const catalogFileUnit = (fileName: string): string => `catalog-file/${fileName}`;
