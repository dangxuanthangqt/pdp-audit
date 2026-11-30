// Peer-mode prices, packs and card & bouquet bundles (Python `PriceChecker._mode_compare`, `_mode_config`, `_pack`).

import { checkResult, MANUAL, money, NO_REFERENCE, PASS, type CheckResult } from '@/lib/checks/model';
import { PRICE } from '@/lib/domain/check-items';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import type { CheckProduct } from '@/lib/domain/product';
import type { ConfigurationRule } from '@/lib/rules/schemas-price';
import { fixed, outcome } from './fixed-outcome';
import { bundleParts, packSubtype } from './peer-bundle';
import { distribution, groupLabel, type PeerKey } from './peer-index';
import type { MainPrice, PriceCore } from './price-core';
import { CARD_BOUQUET_CFGS, licKey, licLabel, siteValue, SUBTYPED_PACKS, WILDCARD } from './price-text';
import { packSize } from './variant';

/** `_mode_compare`: compare with the most common price of the peer group. */
export function modeCompare(
  c: PriceCore, prod: CheckProduct, odoo: OdooProduct, key: PeerKey, basisIn: string[],
  opts: { noRefLabel?: string | null; extraNote?: string } = {},
): MainPrice {
  const sv = siteValue(prod);
  const label = groupLabel(key);
  if (c.peers === null || !c.peers.ready) {
    const reason = "Catalog index missing – run 'refresh-catalog' to compare with peer prices";
    return [checkResult(PRICE, MANUAL, reason, { site_value: sv, rule_text: `Peer mode · ${label}`, basis: basisIn }), null, 'mode'];
  }
  const group = c.peers.group(key);
  const n = group.entries().reduce((s, [, k]) => s + k, 0);
  const dist = distribution(group);
  const detail: Record<string, unknown> = {
    peer_group: label, distribution: Object.fromEntries(group.entries().map(([p, k]) => [money(p), k])),
  };
  let rt = `Peer mode · ${label}`;
  const basis = [...basisIn, `Peers: ${dist || 'none'}`];
  const price = prod.price!;
  let res: CheckResult;
  if (n === 0) {
    res = checkResult(PRICE, PASS, 'No other SKUs to compare', { site_value: sv, rule_text: rt, basis, detail });
  } else if (n <= 2) {
    res = checkResult(PRICE, PASS, `Only ${n} SKU(s) to compare (${dist})`, { site_value: sv, rule_text: rt, basis, detail });
  } else {
    const top = group.mostCommon();
    if (top.length > 1 && top[0]![1] === top[1]![1]) {
      res = checkResult(PRICE, MANUAL, `No single most common price in the peer group: ${dist}`, { site_value: sv, rule_text: rt, basis, detail });
    } else {
      const [mode, cnt] = top[0]!;
      rt = `Peer mode · ${label} = ${money(mode)}`;
      res = outcome(c, prod, odoo, mode, rt, basis, {
        failReason: `Peer mode is ${money(mode)} (${cnt} of ${n} SKUs); this SKU is ${money(price)}`, detail,
      });
      if (res.status === PASS && !res.reason) res.reason = `Matches peer mode (${cnt} of ${n} SKUs)`;
    }
  }
  if (opts.extraNote) res.reason = res.reason ? `${opts.extraNote}; ${res.reason}` : opts.extraNote;
  if (opts.noRefLabel) {
    res.detail.mode_status = res.status;
    res.detail.missing = { configuration: key[0], variant: opts.noRefLabel, license: licLabel(key[3]) };
    res.status = NO_REFERENCE;
    res.reason = `No fixed price on file for ${opts.noRefLabel}; compared to peer mode: ${res.reason}`;
  }
  return [res, null, 'mode'];
}

/** `_mode_config`: fixed price for the sizes listed in fixed_by_pack_size, peer mode for the rest. */
export function modeConfig(c: PriceCore, prod: CheckProduct, odoo: OdooProduct, cfg: string, rule: ConfigurationRule, licensed: boolean, basis: string[]): MainPrice {
  const fixedBySize = rule.fixed_by_pack_size;
  const [size, why, problem] = packSize(prod, odoo, cfg);
  basis.push(why);
  if (problem) return [checkResult(PRICE, MANUAL, problem, { site_value: siteValue(prod), basis }), null, 'mode'];
  const table = size === null ? undefined : fixedBySize?.get(size);
  if (table !== undefined) {
    const [res] = fixed(c, prod, odoo, cfg, `${size}-pack`, table, licensed, basis);
    return [res, null, 'mode'];
  }
  return modeCompare(c, prod, odoo, [cfg, null, size, licensed], basis);
}

/** `_pack`: bundle_prices.yaml entry for (configuration, sub-type, size); peer mode (NO_REFERENCE) without one. */
export function pack(c: PriceCore, prod: CheckProduct, odoo: OdooProduct, cfg: string, licensed: boolean, basis: string[]): MainPrice {
  const sv = siteValue(prod);
  const [size, why, problem] = packSize(prod, odoo, cfg);
  basis.push(why);
  if (problem) return [checkResult(PRICE, MANUAL, problem, { site_value: sv, basis }), null, 'pack'];
  const lk = licKey(licensed);
  let entry: { name: string; license: number | null; non_license: number | null } | undefined;
  let sub: string | null;
  if (CARD_BOUQUET_CFGS.has(cfg)) {
    const [card, bouquet, bwhy] = bundleParts(c, prod, odoo);
    basis.push(bwhy);
    if (!(card && bouquet)) {
      return modeCompare(c, prod, odoo, [cfg, WILDCARD, size, licensed], basis, { extraNote: 'Bundle components unknown' });
    }
    entry = c.cardBouquets.find((e) => e.card === card && e.bouquet === bouquet);
    sub = `${card} + ${bouquet}`;
  } else {
    sub = SUBTYPED_PACKS.has(cfg) ? packSubtype(c, prod, odoo, cfg) : null;
    if (SUBTYPED_PACKS.has(cfg)) {
      basis.push(`Subtype: ${sub || 'unknown'}`);
      if (sub === null) return [checkResult(PRICE, MANUAL, `${cfg} type not identifiable (title/components)`, { site_value: sv, basis }), null, 'pack'];
    }
    entry = c.packs.find((e) => e.configuration === cfg && Math.trunc(e.size) === size && (e.subtype === undefined || e.subtype === sub));
  }
  const key: PeerKey = [cfg, sub, size, licensed];
  const exp = entry?.[lk];
  if (entry !== undefined && exp !== null && exp !== undefined) {
    return [outcome(c, prod, odoo, exp, `${entry.name} · ${licLabel(licensed)} = ${money(exp)}`, basis), null, 'pack'];
  }
  const what = entry ? `${entry.name} (${licLabel(licensed)})` : groupLabel(key);
  return modeCompare(c, prod, odoo, key, basis, { noRefLabel: what });
}
