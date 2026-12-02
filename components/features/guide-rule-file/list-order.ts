// Which lists of the rules file the guide says are order-dependent and which order-free (messages
// `guideRuleFile.structure.order.{matters,free}`). Read from the checkers, not from the schema (JSON Schema cannot say it):
//   packs               first pack that matches wins                      lib/rules/standard/validate-price-entries.ts (PACK_KEY_OVERLAP)
//   title_variants      first keyword found in the title wins             lib/checks/price/main-price.ts
//   title_edge_cases    same loop, after the profile's title_variants     lib/checks/price/main-price.ts
//   language_prefixes   removed one after the other, in list order        lib/checks/naming/spelling-recipient.ts
//   occasions           the order decides the season result               lib/rules/standard/schemas-shared.ts
//   children            bubbles follow the order on the page              lib/rules/standard/schemas-shared.ts
// and the word lists a Set or `.some` reads, where the order is nothing. A test keeps this list, the messages and the
// field names of the schema the same, so a list cannot be added to or dropped from the text on its own.

export const ORDER_MATTERS = ['packs', 'title_variants', 'title_edge_cases', 'language_prefixes', 'occasions', 'children'] as const;
export const ORDER_FREE = ['capitalization_whitelist', 'brand_words', 'description_words', 'exclude_keywords'] as const;
