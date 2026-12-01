// Product types + shared units → old description_rules.yaml; and the 5 old files built from ONE shared unit each
// (settings, recipient_aliases, odoo_columns `columns`, seasons, collection_children), each with its own entry point so
// a page or job that needs only one of them (phase 06) never depends on the product types or the other units.
// Keyed lists become ordered maps again (occasion order and bubble order matter to the season and catalog code).

import { textValue } from '../decision-schema';
import type { RuleSet } from '../load-all-rules';
import {
  CHILDREN_DUPLICATE_PARENT,
  DUPLICATE_LIST_KEY,
  ODOO_COLUMN_DUPLICATE_FIELD,
  SEASON_DUPLICATE_OCCASION,
  sharedUnitKey,
} from '../rule-issue';
import { CollectionChildrenFile, OdooColumnsFile, SeasonsFile, SettingsFile } from '../schemas-config';
import { RecipientAliasesFile } from '../schemas-naming';
import { optionalKey, uniqueKeyed, wordList } from './compile-keyed-entries';
import { compileLegacyFile, type CompileResult } from './compile-legacy-file-result';
import type { CompileProductType } from './compile-price-rules';
import type { CoverInside } from './schemas-product-type';
import type { SharedParams, SpellingShared, Thresholds } from './schemas-shared';

type Obj = Record<string, unknown>;

/**
 * Old description_rules.yaml. The 4 Cover/Inside lists are always written (empty = []), in product type order;
 * `old_sku_max` is never written (the old file has none; the checker reads it from settings).
 */
export function compileDescriptionRules(profiles: readonly CompileProductType[], thresholds: Thresholds, spelling: SpellingShared): Obj {
  const lists: Record<Exclude<CoverInside, 'auto'>, string[]> = { exempt: [], old_exempt: [], front: [], required: [] };
  for (const { product: p } of profiles) {
    const cover = p.description?.cover_inside;
    if (cover && cover !== 'auto') lists[cover].push(p.configuration);
  }
  return {
    ...optionalKey('min_paragraph_words', thresholds.min_paragraph_words),
    cover_inside_exempt: lists.exempt,
    cover_inside_old_exempt: lists.old_exempt,
    front_required: lists.front,
    cover_inside_extra: lists.required,
    ...optionalKey('spell_whitelist', wordList(spelling.description_words)),
  };
}

/** Old settings.yaml from shared/thresholds. */
export const compileSettingsFile = (t: Thresholds): CompileResult<RuleSet['settings']> =>
  compileLegacyFile('settings', SettingsFile, () => ({ ...optionalKey('old_sku_max', t.old_sku_max), ...optionalKey('wreath_new_min', t.wreath_new_min) }));

/** Old recipient_aliases.yaml from shared/recipients (`words: null` kept). */
export const compileRecipientAliasesFile = (r: SharedParams['recipients']): CompileResult<RuleSet['recipientAliases']> =>
  compileLegacyFile('recipientAliases', RecipientAliasesFile, (issues) => {
    const at = { unit: sharedUnitKey('recipients'), listPath: 'recipients', keyField: 'recipient', code: DUPLICATE_LIST_KEY };
    const entries = r.recipients && uniqueKeyed(r.recipients, (e) => e.recipient, at, issues);
    const recipients = entries && Object.fromEntries(entries.map(([name, e]) => [name, e.words === null ? null : e.words.map(textValue)]));
    return { ...optionalKey('language_prefixes', wordList(r.language_prefixes)), ...optionalKey('recipients', recipients) };
  });

/** `loadOdooColumns()`: field → header, in column order (`notes` are prose for people; `resolution` was never read). */
export function compileOdooColumnsFile(c: SharedParams['odoo-columns']): CompileResult<RuleSet['odooColumns']> {
  const res = compileLegacyFile('odooColumns', OdooColumnsFile, (issues) => {
    const at = { unit: sharedUnitKey('odoo-columns'), listPath: 'columns', keyField: 'field', code: ODOO_COLUMN_DUPLICATE_FIELD };
    return { columns: Object.fromEntries(uniqueKeyed(c.columns, (col) => col.field, at, issues).map(([field, col]) => [field, col.header])) };
  });
  return 'issues' in res ? res : { value: res.value.columns };
}

/** Old seasons.yaml; `exclude_keywords: null` stays null, an absent key stays absent. */
export const compileSeasonsFile = (s: SharedParams['seasons']): CompileResult<RuleSet['seasons']> =>
  compileLegacyFile('seasons', SeasonsFile, (issues) => {
    const at = { unit: sharedUnitKey('seasons'), listPath: 'occasions', keyField: 'occasion', code: SEASON_DUPLICATE_OCCASION };
    const occasions = uniqueKeyed(s.occasions, (o) => o.occasion, at, issues).map(([name, o]) => [
      name,
      {
        ...optionalKey('google', wordList(o.google)),
        ...optionalKey('hebcal', wordList(o.hebcal)),
        ...optionalKey('nager_sg', wordList(o.nager_sg)),
        ...optionalKey('fixed', o.fixed),
        ...optionalKey('range', o.range && [o.range[0], o.range[1]]),
        ...optionalKey('rule', o.rule),
        ...optionalKey('keywords', wordList(o.keywords)),
        ...optionalKey('exclude_keywords', o.exclude_keywords === null ? null : wordList(o.exclude_keywords)),
      },
    ]);
    return {
      ...optionalKey('lookahead_days', s.lookahead_days),
      ...optionalKey('membership_max_age_hours', s.membership_max_age_hours),
      ...optionalKey('calendar_max_age_days', s.calendar_max_age_days),
      occasions: Object.fromEntries(occasions),
      ...optionalKey('excluded', wordList(s.excluded)),
    };
  });

/** Old collection_children.yaml: parent → bubbles in page order; `null` children and `label: null` kept. */
export const compileCollectionChildrenFile = (c: SharedParams['collection-children']): CompileResult<RuleSet['collectionChildren']> =>
  compileLegacyFile('collectionChildren', CollectionChildrenFile, (issues) => {
    const at = { unit: sharedUnitKey('collection-children'), listPath: 'parents', keyField: 'parent', code: CHILDREN_DUPLICATE_PARENT };
    return Object.fromEntries(
      uniqueKeyed(c.parents, (p) => p.parent, at, issues).map(([parent, p]) => [
        parent,
        p.children === null ? null : p.children.map((b) => ({ handle: b.handle, ...optionalKey('label', b.label) })),
      ]),
    );
  });
