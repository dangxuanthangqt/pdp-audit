// API the ported check tests expect from phase 04 (lib/checks/**). Python names in comments.
// Products/records are Python dicts → snake_case fields (lib/domain); options are camelCase.

import type { CheckResult } from '@/lib/checks/model';
import type { CheckProduct } from '@/lib/domain/product';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import type { DescriptionRules } from '@/lib/rules/schemas-description';
import type { BundleRules, NamingRules, PriceSettings, RecipientAliases, RetailRules } from '@/lib/rules/rule-sets';

/** PeerIndex key: (configuration, subtype, size, licensed). subtype "*" = any subtype of that size/license. */
export type PeerKey = readonly [configuration: string, subtype: string | null, size: number | null, licensed: boolean];

/** price.PeerIndex: selling prices of the audited catalog, grouped by PeerKey. */
export interface PeerIndexApi {
  readonly ready: boolean;
  add(key: PeerKey, price: number): void;
}

/** price.PriceChecker(retail_rules, bundle_rules, settings, odoo_lookup, peers=, license_names=, occasion_names=). */
export interface PriceCheckerOptions {
  peers?: PeerIndexApi;
  licenseNames?: Iterable<string>;
  occasionNames?: Iterable<string>;
}
export interface PriceModule {
  PeerIndex: new (opts?: { ready?: boolean }) => PeerIndexApi;
  PriceChecker: new (
    retail: RetailRules,
    bundles: BundleRules,
    settings: PriceSettings,
    odooLookup: (sku: string) => OdooProduct | null | undefined,
    opts?: PriceCheckerOptions,
  ) => { check(prod: CheckProduct): CheckResult[] };
}

/** pyspellchecker 0.9.1 `SpellChecker.unknown()` over the exported word list. */
export interface SpellChecker {
  unknown(words: Iterable<string>): Set<string>;
}
/** checks/runner.make_spell_checker. */
export interface SpellingModule {
  makeSpellChecker(): SpellChecker;
}

/** naming.NameIndex: titles of the whole catalog (N8 duplicates). */
export interface NameIndexApi {
  readonly ready: boolean;
  add(handle: string, title: string, sku: string | null, price: number | null): void;
}
export interface NameCheckerOptions {
  index?: NameIndexApi;
  licenseNames?: Iterable<string>;
  spell?: SpellChecker | null;
  /** license name -> brand (license_brand_map). */
  licenseBrands?: Readonly<Record<string, string>>;
}
/** char_diff opcode: [tag, a-part, b-part]. */
export type CharDiffOp = [tag: 'equal' | 'replace' | 'delete' | 'insert', a: string, b: string];
export interface NamingModule {
  NameIndex: new (opts?: { ready?: boolean }) => NameIndexApi;
  NameChecker: new (rules: NamingRules, aliases: RecipientAliases, opts?: NameCheckerOptions) => {
    check(prod: CheckProduct): CheckResult[];
  };
  /** naming.char_diff(a, b). */
  charDiff(a: string, b: string): CharDiffOp[];
  /** naming.compile_pattern: a JS RegExp (lib/py-compat pyRegex) anchored ^…$. */
  compilePattern(pattern: string): RegExp;
}

/** content.DescriptionChecker(cfg, spell=None, whitelist=(), license_words=()). */
export interface DescriptionModule {
  DescriptionChecker: new (
    cfg?: DescriptionRules,
    spell?: SpellChecker | null,
    whitelist?: Iterable<string>,
    licenseWords?: Iterable<string>,
  ) => { check(prod: CheckProduct): CheckResult[] };
  /** content.product_paragraph(text, min_words). */
  productParagraph(text: string | null | undefined, minWords: number): string | null;
  /** content.is_single_card(configuration, cfg). */
  isSingleCard(configuration: string | null | undefined, cfg: DescriptionRules): boolean;
}
