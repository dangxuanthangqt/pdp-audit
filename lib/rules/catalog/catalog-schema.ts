// One rule of the catalog (`rules/catalog/*.yaml`): what a check says in the app, under one stable code. The catalog
// describes the checkers and points at their code; the logic stays in the code, and the English messages are not copied
// here. Spec of the fields: plan 261201-1055-unified-rule-standard, phase 01.

import { z } from 'zod';
import { STATUSES } from '@/lib/checks/model';
import { isCheckItem, ITEM_AREA, type Area, type CheckItem } from '@/lib/domain/check-items';
import { Decision } from '../decision-schema';
import { PRICE_METHODS } from '../standard/schemas-product-type-price';
import { parseCatalogParam } from './catalog-params';

export const CATALOG_AREAS = ['pre-check', 'price', 'name', 'description', 'season', 'image'] as const;
export type CatalogArea = (typeof CATALOG_AREAS)[number];

/** The code prefix of each area. */
const PREFIX_AREA: Readonly<Record<string, CatalogArea>> = {
  PRE: 'pre-check', PRICE: 'price', NAME: 'name', DESC: 'description', SEASON: 'season', IMAGE: 'image',
};
/** The area of a check item (`ITEM_AREA`) in catalog words. */
const ITEM_CATALOG_AREA: Readonly<Record<Area, CatalogArea>> = { price: 'price', name: 'name', desc: 'description', image: 'image', season: 'season' };

export const CATALOG_ID = /^(PRE|PRICE|NAME|DESC|SEASON|IMAGE)-[A-Z0-9]+(-[A-Z0-9]+)*$/;
/** `<file under lib/>#<symbol>`, or `removed` for a rule taken out of the code (its code stays reserved). */
export const CATALOG_CODE_REF = /^[A-Za-z0-9_./-]+\.tsx?#[A-Za-z_$][A-Za-z0-9_$]*$/;
export const REMOVED = 'removed';

const Outcome = z.strictObject({ status: z.enum(STATUSES), when: z.string().min(1) });

/** Which product types the rule applies to; absent = every audited product type. */
const AppliesTo = z.union([z.strictObject({ price_method: z.enum(PRICE_METHODS) }), z.strictObject({ audited: z.literal(false) })], {
  error: 'expected { price_method: <method> } or { audited: false }',
});

export const CatalogRule = z
  .strictObject({
    id: z.string().regex(CATALOG_ID, 'a code looks like PRICE-ODOO-MSRP: area prefix, then capital letters and digits split by -'),
    /** Short English title. */
    title: z.string().min(1),
    area: z.enum(CATALOG_AREAS),
    check_items: z.array(z.custom<CheckItem>(isCheckItem, 'unknown check item')).min(1),
    /** Position inside the area; unique per area. */
    order: z.number().int().nonnegative(),
    /** 1–2 Vietnamese sentences; the spec copies them as they are. */
    purpose: z.string().min(1),
    params: z.array(z.string()),
    applies_to: AppliesTo.optional(),
    /** The statuses this rule can give and when (spec tables), one entry per status. */
    outcomes: z.array(Outcome).min(1),
    code: z.string().regex(new RegExp(`${CATALOG_CODE_REF.source}|^${REMOVED}$`), 'expected <file>#<symbol> or removed'),
    decision: Decision,
    status: z.enum(['active', 'disabled']),
  })
  .superRefine((rule, ctx) => {
    const fail = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message });
    const prefix = PREFIX_AREA[rule.id.split('-')[0]!];
    if (prefix && prefix !== rule.area) fail(['id'], `the code prefix belongs to area '${prefix}', not '${rule.area}'`);
    rule.check_items.forEach((item, i) => {
      if (rule.check_items.indexOf(item) !== i) return fail(['check_items', i], `'${item}' is listed twice`);
      if (rule.area !== 'pre-check' && ITEM_CATALOG_AREA[ITEM_AREA[item]] !== rule.area) {
        fail(['check_items', i], `'${item}' is not an item of area '${rule.area}'`);
      }
    });
    rule.outcomes.forEach((o, i) => {
      if (rule.outcomes.findIndex((x) => x.status === o.status) !== i) fail(['outcomes', i, 'status'], `status ${o.status} is listed twice`);
    });
    rule.params.forEach((param, i) => {
      const parsed = parseCatalogParam(param);
      if ('error' in parsed) return fail(['params', i], parsed.error);
      if (rule.params.indexOf(param) !== i) fail(['params', i], `'${param}' is listed twice`);
    });
    if ((rule.status === 'disabled') !== (rule.code === REMOVED)) fail(['code'], 'a disabled rule has `code: removed`, an active rule names its code');
  });

export type CatalogRule = z.output<typeof CatalogRule>;
export type CatalogOutcome = CatalogRule['outcomes'][number];
