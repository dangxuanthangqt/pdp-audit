// Every label KEY the Rules view models can return (plan 261201-1055 phase 07), for the UI's messages (i18n: UI phase
// 10 words each one in messages/{vi,en}/rules.json). The view models never return a sentence, only these keys and the
// rule values as written; tests/unit/pages/rule-label-keys.test.ts proves no view model returns a key outside the list.
//   shared   `shared.<unit>`, `shared.<unit>.<key>` and the table columns `shared.<unit>.<list>.<column>` (list = the
//            key that holds the list or map, as shared-value-view.ts names them), derived from the unit schemas

import { CATALOG_AREAS } from '@/lib/rules/catalog/catalog-schema';
import { sharedUnitKeys } from '@/lib/rules/catalog/catalog-params';
import { RULE_CHANGE_SOURCES } from '@/lib/rules/history/write-rule-change-set';
import { RULE_SCHEMA_TOO_NEW, RULES_EMPTY, RULES_STALE } from '@/lib/rules/rule-issue';
import { NOT_SOLD, UNKNOWN_PRICE } from '@/lib/rules/standard/price-token';
import { COVER_INSIDE, PRODUCT_TYPE_GROUPS } from '@/lib/rules/standard/schemas-product-type';
import { PRICE_METHODS } from '@/lib/rules/standard/schemas-product-type-price';
import { SHARED_UNIT_NAMES, SHARED_UNIT_SCHEMAS } from '@/lib/rules/standard/schemas-shared';
import { TRACKED_ODOO_FIELDS } from '@/lib/odoo-values/tracked-odoo-fields';
import type { AppliesToView, CatalogParamView } from './rule-catalog-view-model';
import type { NameView } from './product-type-detail-view-model';
import { PRICE_TABLE_KINDS } from './product-type-price-view-model';
import type { RulesPageState } from './rules-page-state';

/** What a Zod 4 schema exposes of its structure (`_zod.def`), enough to find the columns of lists and maps. */
interface SchemaNode {
  _zod: { def: { type: string; innerType?: SchemaNode; element?: SchemaNode; valueType?: SchemaNode; shape?: Record<string, SchemaNode> } };
}

/** The object a list or map holds as rows (optional / nullable unwrapped), or null when its items are not objects. */
function rowObject(node: SchemaNode | undefined): Record<string, SchemaNode> | null {
  const def = node?._zod.def;
  if (!def) return null;
  if (def.type === 'optional' || def.type === 'nullable') return rowObject(def.innerType);
  if (def.type === 'array') return objectShape(def.element);
  if (def.type === 'record') return objectShape(def.valueType) ?? { value: def.valueType! };
  return null;
}

function objectShape(node: SchemaNode | undefined): Record<string, SchemaNode> | null {
  const def = node?._zod.def;
  if (!def) return null;
  if (def.type === 'optional' || def.type === 'nullable') return objectShape(def.innerType);
  return def.type === 'object' && def.shape ? def.shape : null;
}

function columnKeys(prefix: string, listName: string, node: SchemaNode, out: Set<string>): void {
  const row = rowObject(node);
  if (!row) return;
  for (const [col, child] of Object.entries(row)) {
    if (col === 'decision') continue;
    out.add(`${prefix}.${listName}.${col}`);
    columnKeys(prefix, col, child, out);
  }
}

function sharedLabelKeys(): string[] {
  const out = new Set<string>();
  for (const unit of SHARED_UNIT_NAMES) {
    const prefix = `shared.${unit}`;
    out.add(prefix);
    const shape = (SHARED_UNIT_SCHEMAS[unit] as unknown as SchemaNode)._zod.def.shape!;
    for (const key of sharedUnitKeys(unit)) {
      out.add(`${prefix}.${key}`);
      columnKeys(prefix, key, shape[key]!, out);
    }
  }
  return [...out];
}

export const RULE_LABEL_KEYS = {
  productTypeGroup: PRODUCT_TYPE_GROUPS,
  priceMethod: PRICE_METHODS,
  coverInside: COVER_INSIDE,
  /** PriceCell `{kind: 'null', labelKey}`: a price nobody gives. */
  nullPrice: [NOT_SOLD, UNKNOWN_PRICE],
  priceTable: PRICE_TABLE_KINDS,
  nameKind: ['patterns', 'pattern_set', 'pass_all'] as const satisfies readonly NameView['kind'][],
  catalogArea: CATALOG_AREAS,
  catalogStatus: ['active', 'disabled'],
  appliesTo: ['all-audited', 'price-method', 'not-audited'] as const satisfies readonly AppliesToView['kind'][],
  catalogParamKind: ['shared', 'profile', 'invalid'] as const satisfies readonly CatalogParamView['kind'][],
  rulesState: ['ok', 'invalid', 'stale', 'empty'] as const satisfies readonly RulesPageState[],
  rulesMessage: [RULES_STALE, RULES_EMPTY, RULE_SCHEMA_TOO_NEW],
  issueSeverity: ['error', 'warning', 'info'],
  changeSource: RULE_CHANGE_SOURCES,
  historyParam: ['unit', 'source', 'page', 'set'],
  odooField: TRACKED_ODOO_FIELDS,
  shared: sharedLabelKeys(),
} as const;

export type RuleLabelKeyGroup = keyof typeof RULE_LABEL_KEYS;
