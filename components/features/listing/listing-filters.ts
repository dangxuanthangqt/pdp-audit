// URL query <-> `Filters` of the read-model contract. The parsing and serialising live in the read model
// (lib/views/filters.ts, Python `views.Filters`): unknown or invalid values fall back to the default instead of failing the page,
// so a bookmarked URL from an older build still opens. This module only gives the pages their names for it.

import { DEFAULT_FILTERS, filtersFromQuery, filtersToQuery } from '@/lib/views/filters';

export type SearchParamsInput = Record<string, string | string[] | undefined>;

export { DEFAULT_FILTERS, filtersToQuery };
export const parseListingFilters = (sp: SearchParamsInput) => filtersFromQuery(sp);
