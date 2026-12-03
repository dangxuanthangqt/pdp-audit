// Which sentence of messages/{vi,en}/guide-rule-file.json (`field.<key>`) explains a field of the rules file. The fields
// themselves come from the file's JSON Schema (formFieldDescriptors); only the meaning is written by hand, and
// tests/unit/rules-edit/guide-field-rows.test.ts fails when a field of the schema has none, or a sentence has no field.
//
// A key is chosen by the field's own name (`BY_NAME`); a name that means two things is told apart by its full path
// (`BY_PATH`, with `|<price method>` for a path both `variants` and `wreath_age` use). A list element or table row
// (`[]`, `.*`) has no sentence of its own: its parent explains it. `decision` is explained once, not per field.

/** Field name (the last part of the path) → key. */
const BY_NAME: Readonly<Record<string, string>> = {
  configuration: 'configuration', group: 'group', audited: 'audited', price: 'price', method: 'method', prices: 'prices',
  non_license: 'nonLicense', license: 'license', single_item: 'singleItem', title_variants: 'titleVariants',
  manual_prices: 'manualPrices', variants: 'variants', allowed: 'allowed', fixed_by_pack_size: 'fixedBySize', size: 'size',
  packs: 'packs', by_pack_size: 'bySize', by_variant_keyword: 'byKeyword', card_bouquet_bundles: 'bundles',
  name: 'name', patterns: 'patterns', pattern_set: 'patternSet', rule: 'rule', note: 'note', description: 'description',
  cover_inside: 'coverInside', notes: 'notes',
  old_sku_max: 'oldSkuMax', wreath_new_min: 'wreathNewMin', min_paragraph_words: 'minParagraphWords',
  title_edge_cases: 'titleEdgeCases', pattern_sets: 'patternSets', trademarks: 'trademarks', word: 'trademarkWord',
  form: 'trademarkForm', capitalization_whitelist: 'capitalizationWhitelist', brand_words: 'brandWords',
  description_words: 'descriptionWords', language_prefixes: 'languagePrefixes', recipients: 'recipients',
  recipient: 'recipient', words: 'recipientWords', columns: 'columns', field: 'columnField', header: 'columnHeader',
  lookahead_days: 'lookaheadDays', membership_max_age_hours: 'membershipMaxAgeHours', calendar_max_age_days: 'calendarMaxAgeDays',
  occasions: 'occasions', occasion: 'occasion', google: 'google', hebcal: 'hebcal', nager_sg: 'nagerSg', fixed: 'fixed',
  range: 'range', keywords: 'keywords', exclude_keywords: 'excludeKeywords', excluded: 'excluded', parents: 'parents',
  parent: 'parent', children: 'children', handle: 'handle', label: 'label',
};

/** Full path (`|method` when the same path belongs to two price methods) → key, where the name alone is not enough. */
const BY_PATH: Readonly<Record<string, string>> = {
  'price.variants|wreath_age': 'wreathVariants',
  'price.variants.new': 'wreathNew',
  'price.variants.old': 'wreathOld',
  'price.packs|peer_mode': 'packsUnused',
  'price.title_variants[].keyword': 'titleVariantKeyword',
  'price.title_variants[].name': 'titleVariantName',
  'price.title_variants[].prices': 'titleVariantPrices',
  'price.manual_prices[].license': 'manualLicense',
  'price.manual_prices[].price': 'manualPrice',
  'price.manual_prices[].note': 'manualNote',
  'price.allowed.non_license': 'allowedNonLicense',
  'price.allowed.license': 'allowedLicense',
  'price.packs[].name': 'packName',
  'price.packs[].subtype': 'packSubtype',
  'price.packs[].size': 'packSize',
  'price.card_bouquet_bundles[].name': 'bundleName',
  'price.card_bouquet_bundles[].card': 'bundleCard',
  'price.card_bouquet_bundles[].bouquet': 'bundleBouquet',
  'title_edge_cases[].keyword': 'edgeKeyword',
  'title_edge_cases[].status': 'edgeStatus',
  'title_edge_cases[].reason': 'edgeReason',
  'occasions[].rule': 'occasionRule',
};

const SEGMENTS = (path: string) => path.split('.');
/** A list element or a table row: explained by its parent. */
export const isElementPath = (path: string): boolean => path.endsWith('[]') || path.endsWith('.*');
/** Anything inside a `decision`: explained once on the page. */
export const isDecisionPath = (path: string): boolean => SEGMENTS(path).includes('decision');

/** The `field.<key>` sentence of a field; null for a list element, a table row or a `decision` part. */
export function fieldMeaningKey(path: string, method?: string): string | null {
  if (isElementPath(path) || isDecisionPath(path)) return null;
  const exact = BY_PATH[method ? `${path}|${method}` : path] ?? BY_PATH[path];
  if (exact) return exact;
  const name = SEGMENTS(path).pop()!.replace(/\[\]$/, '');
  return BY_NAME[name] ?? null;
}

/** The keys this module can answer with: the test proves each has a sentence and a field. */
export const MEANING_KEYS: readonly string[] = [...new Set([...Object.values(BY_NAME), ...Object.values(BY_PATH)])];

/**
 * The fields that carry an ⓘ button in the edit forms (plan 261202-2229 phase 06): the main ones first, the rest follow the same
 * way. Each has `fieldHelp.<key>.{short,what,example,ifWrong}` in guide-rule-file.json, next to its `field.<key>` sentence of the guide.
 */
export const HELP_KEYS = [
  'configuration', 'group', 'audited', 'method', 'nonLicense', 'license', 'patterns', 'patternSet', 'coverInside',
  'oldSkuMax', 'wreathNewMin', 'minParagraphWords', 'keywords', 'excludeKeywords',
] as const;

/** The stand-ins for the characters of a name pattern: the messages carry no literal braces. */
export const HELP_TOKENS = { tokenName: '{name}', tokenN: '{n}', tokenRecipient: '{recipient}' };

export type HelpKey = (typeof HELP_KEYS)[number];
const isHelpKey = (key: string | null): key is HelpKey => (HELP_KEYS as readonly string[]).includes(key ?? '');

/**
 * The help key of a form field (its schema path), or null when the field has no ⓘ. A price cell repeated in a table row
 * (`price.packs[].non_license`, a map's `*.license`) gets none: it would put the same ⓘ and hint under every row.
 */
export function helpKeyOf(template: string): HelpKey | null {
  const key = fieldMeaningKey(template);
  if (!isHelpKey(key)) return null;
  if ((key === 'nonLicense' || key === 'license') && /\[\]|\.\*\./.test(template)) return null;
  return key;
}
