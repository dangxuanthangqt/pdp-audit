// `collections.Counter` with Python's tie rule: `most_common()` orders by count, highest first, and equal counts
// keep the order in which the keys were FIRST counted (the peer-price mode and the license-brand vote depend on
// it). Facts: pycompat-cases.json `ordering.counter`.

/** Keys must be primitives: JS Map identity is SameValueZero, like Python hash/eq for str/int/float keys. */
export type CounterKey = string | number | boolean | bigint | null;

export class PyCounter<K extends CounterKey> {
  private readonly counts = new Map<K, number>();

  constructor(items?: Iterable<K>) {
    if (items) for (const k of items) this.add(k);
  }

  /** `counter[k] += n`. */
  add(k: K, n = 1): void {
    this.counts.set(k, (this.counts.get(k) ?? 0) + n);
  }

  /** `counter[k]` (0 when absent). */
  get(k: K): number {
    return this.counts.get(k) ?? 0;
  }

  get size(): number {
    return this.counts.size;
  }

  /** `counter.items()` in first-counted order. */
  entries(): [K, number][] {
    return [...this.counts];
  }

  /** `counter.most_common(n)`. */
  mostCommon(n?: number): [K, number][] {
    const sorted = [...this.counts].sort((a, b) => b[1] - a[1]); // Array.prototype.sort is stable
    return n === undefined ? sorted : sorted.slice(0, Math.max(0, n));
  }
}

/** `Counter(items).most_common(n)`. */
export const mostCommon = <K extends CounterKey>(items: Iterable<K>, n?: number): [K, number][] =>
  new PyCounter(items).mostCommon(n);
