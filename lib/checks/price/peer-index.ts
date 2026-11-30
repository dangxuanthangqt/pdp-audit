// Python `price.PeerIndex`, `distribution`, `group_label`: selling prices of every audited catalog product, grouped
// by (configuration, subtype, size, licensed). A group key with subtype "*" collects every subtype of that size.

import { money } from '@/lib/checks/model';
import { PyCounter } from '@/lib/py-compat/most-common';
import { pyRound } from '@/lib/py-compat/py-number-format';
import { comparePyValues } from '@/lib/py-compat/sorting';
import { licLabel, WILDCARD } from './price-text';

/** (configuration, subtype, size, licensed): a Python tuple key. */
export type PeerKey = readonly [configuration: string, subtype: string | null, size: number | null, licensed: boolean];

const keyId = (k: PeerKey): string => JSON.stringify(k);

export class PeerIndex {
  readonly ready: boolean;
  private readonly groups = new Map<string, { key: PeerKey; prices: PyCounter<number> }>();

  constructor(opts: { ready?: boolean } = {}) {
    this.ready = opts.ready ?? true;
  }

  private counter(key: PeerKey): PyCounter<number> {
    const id = keyId(key);
    let g = this.groups.get(id);
    if (!g) {
      g = { key, prices: new PyCounter<number>() };
      this.groups.set(id, g);
    }
    return g.prices;
  }

  /** `add(key, price)`: counts the price (rounded to cents) in its group and in the "*" subtype group. */
  add(key: PeerKey, price: number): void {
    const p = pyRound(price, 2);
    this.counter(key).add(p);
    const [cfg, , size, lic] = key;
    this.counter([cfg, WILDCARD, size, lic]).add(p);
  }

  /** `groups[key] = Counter(...)`: install a precomputed group (golden context fixtures). */
  setGroup(key: PeerKey, prices: Iterable<readonly [price: number, count: number]>): void {
    const c = new PyCounter<number>();
    for (const [p, n] of prices) c.add(p, n);
    this.groups.set(keyId(key), { key, prices: c });
  }

  /** `group(key)`: the counter of a group (empty when the group does not exist). */
  group(key: PeerKey): PyCounter<number> {
    return this.groups.get(keyId(key))?.prices ?? new PyCounter<number>();
  }

  /** Every group in insertion order (index statistics, parity). */
  entries(): [PeerKey, PyCounter<number>][] {
    return [...this.groups.values()].map((g) => [g.key, g.prices]);
  }
}

/** `distribution(c)`: "$13 ×5, $15 ×2", most common first, then cheapest. */
export function distribution(c: PyCounter<number>): string {
  return c
    .entries()
    .sort((x, y) => comparePyValues([-x[1], x[0]], [-y[1], y[0]]))
    .map(([p, n]) => `${money(p)} ×${n}`)
    .join(', ');
}

/** `group_label(key)`: "Lovepop Card Pack · 5-pack · license". */
export function groupLabel(key: PeerKey): string {
  const [cfg, sub, size, lic] = key;
  const parts = [cfg];
  if (sub && sub !== WILDCARD) parts.push(sub);
  if (size) parts.push(`${size}-pack`);
  parts.push(licLabel(lic));
  return parts.join(' · ');
}
