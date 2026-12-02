// The 17 automatic check items plus the two view-only rows, with the labels and areas the UI and the Excel export
// use (Python `checks/price.py`, `checks/naming.py`, `checks/content.py`, `views.py` ITEMS). Keys are stored in
// `check_results.check_item` and `reviews.check_item`: never rename them.

export const PRICE = 'price';
export const SIGNALS = 'price_signals';
export const ODOO_MSRP = 'odoo_msrp';
export const ODOO_RETAIL = 'odoo_retail';
export const ODOO_COMPARE = 'odoo_compare_at';
export const PRICE_ITEMS = [PRICE, SIGNALS, ODOO_MSRP, ODOO_RETAIL, ODOO_COMPARE] as const;
export const PRICE_ITEM_LABELS: Readonly<Record<PriceItem, string>> = {
  [PRICE]: 'Price',
  [SIGNALS]: 'Price – signals',
  [ODOO_MSRP]: 'Odoo original price',
  [ODOO_RETAIL]: 'Odoo selling price',
  [ODOO_COMPARE]: 'Odoo compare-at',
};

export const N_PATTERN = 'name_pattern';
export const N_PACK = 'name_pack_hyphen';
export const N_TRADEMARK = 'name_trademark';
export const N_FORMAT = 'name_format';
export const N_SPELLING = 'name_spelling';
export const N_RECIPIENT = 'name_recipient';
export const N_LICENSE = 'name_license';
export const N_DUPLICATE = 'name_duplicate';
export const N_ODOO = 'name_odoo';
export const NAME_ITEMS = [N_PATTERN, N_PACK, N_TRADEMARK, N_FORMAT, N_SPELLING, N_RECIPIENT, N_LICENSE, N_DUPLICATE, N_ODOO] as const;
export const NAME_ITEM_LABELS: Readonly<Record<NameItem, string>> = {
  [N_PATTERN]: 'Name – pattern',
  [N_PACK]: 'Name – #-Pack',
  [N_TRADEMARK]: 'Name – ™/®',
  [N_FORMAT]: 'Name – formatting',
  [N_SPELLING]: 'Name – spelling',
  [N_RECIPIENT]: 'Name – recipient',
  [N_LICENSE]: 'Name – license',
  [N_DUPLICATE]: 'Name – duplicate',
  [N_ODOO]: 'Name – vs Odoo',
};

export const D_PRESENT = 'desc_present';
export const D_COVER_INSIDE = 'desc_cover_inside';
export const D_SPELLING = 'desc_spelling';
export const DESC_ITEMS = [D_PRESENT, D_COVER_INSIDE, D_SPELLING] as const;
export const DESC_ITEM_LABELS: Readonly<Record<DescItem, string>> = {
  [D_PRESENT]: 'Description – present',
  [D_COVER_INSIDE]: 'Description – Cover/Inside',
  [D_SPELLING]: 'Description – spelling',
};

/** Image vs description (Claude Code image check, phase 09). */
export const IMAGE_ITEM = 'image_desc';
/** Only on /season pages (Part B): "Not yet in any <occasion> collection". */
export const SEASON_ITEM = 'season_gap';

export type PriceItem = (typeof PRICE_ITEMS)[number];
export type NameItem = (typeof NAME_ITEMS)[number];
export type DescItem = (typeof DESC_ITEMS)[number];
/** The 17 automatic checks stored in `check_results`. */
export type AutoCheckItem = PriceItem | NameItem | DescItem;
export type CheckItem = AutoCheckItem | typeof IMAGE_ITEM | typeof SEASON_ITEM;

export const AUTO_CHECK_ITEMS: readonly AutoCheckItem[] = [...PRICE_ITEMS, ...NAME_ITEMS, ...DESC_ITEMS];

export const AREAS = { price: 'Price', name: 'Name', desc: 'Description', image: 'Image-Description', season: 'Season' } as const;
export type Area = keyof typeof AREAS;
export const isArea = (v: unknown): v is Area => typeof v === 'string' && Object.hasOwn(AREAS, v);

/** `views.ITEMS`: (item, label, area) in display order. */
export const ITEMS: readonly (readonly [CheckItem, string, Area])[] = [
  ...PRICE_ITEMS.map((k) => [k, PRICE_ITEM_LABELS[k], 'price'] as const),
  ...NAME_ITEMS.map((k) => [k, NAME_ITEM_LABELS[k], 'name'] as const),
  ...DESC_ITEMS.map((k) => [k, DESC_ITEM_LABELS[k], 'desc'] as const),
  [IMAGE_ITEM, 'Image vs description', 'image'],
  [SEASON_ITEM, 'Seasonal collection', 'season'],
];
export const ITEM_LABEL: Readonly<Record<CheckItem, string>> = Object.fromEntries(ITEMS.map(([k, l]) => [k, l])) as Record<CheckItem, string>;
export const ITEM_AREA: Readonly<Record<CheckItem, Area>> = Object.fromEntries(ITEMS.map(([k, , a]) => [k, a])) as Record<CheckItem, Area>;

export const isCheckItem = (v: unknown): v is CheckItem => typeof v === 'string' && v in ITEM_LABEL;
