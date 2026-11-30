// Python `difflib.SequenceMatcher(None, a, b, autojunk=...)`, line for line from CPython 3.12 Lib/difflib.py, for the
// two uses in the tool: `.ratio()` with the default autojunk=True (naming.py:178) and `.get_opcodes()` with
// autojunk=False (naming.py:506). Only isjunk=None is supported (the tool never passes one).
//
// Elements are Python str items, i.e. code points: a string is split with Array.from, so every index in the results
// (opcodes, matching blocks) counts code points, never UTF-16 units. Slice the originals with Array.from(s).slice(i, j).

export type Opcode = readonly [tag: 'replace' | 'delete' | 'insert' | 'equal', i1: number, i2: number, j1: number, j2: number];
export type MatchingBlock = readonly [a: number, b: number, size: number];

export interface SequenceMatcherOptions {
  /** Python default true: from 200 elements on, elements occurring in more than 1% of `b` are not used to seed matches. */
  autojunk?: boolean;
}

export class SequenceMatcher<T = string> {
  private readonly a: readonly T[];
  private readonly b: readonly T[];
  private readonly b2j = new Map<T, number[]>();
  private blocks: MatchingBlock[] | null = null;

  constructor(a: string | readonly T[], b: string | readonly T[], options: SequenceMatcherOptions = {}) {
    this.a = (typeof a === 'string' ? Array.from(a) : a) as readonly T[];
    this.b = (typeof b === 'string' ? Array.from(b) : b) as readonly T[];
    this.chainB(options.autojunk ?? true);
  }

  /** `__chain_b` with no junk function: index every element of b, then drop the popular ones. */
  private chainB(autojunk: boolean): void {
    const { b, b2j } = this;
    b.forEach((elt, i) => {
      const indices = b2j.get(elt);
      if (indices) indices.push(i);
      else b2j.set(elt, [i]);
    });
    const n = b.length;
    if (autojunk && n >= 200) {
      const ntest = Math.floor(n / 100) + 1;
      for (const [elt, indices] of [...b2j]) if (indices.length > ntest) b2j.delete(elt);
    }
  }

  /** `find_longest_match(alo, ahi, blo, bhi)`: earliest-in-a, then earliest-in-b longest block. */
  findLongestMatch(alo = 0, ahi = this.a.length, blo = 0, bhi = this.b.length): MatchingBlock {
    const { a, b, b2j } = this;
    let besti = alo;
    let bestj = blo;
    let bestsize = 0;
    let j2len = new Map<number, number>();
    for (let i = alo; i < ahi; i++) {
      const newj2len = new Map<number, number>();
      for (const j of b2j.get(a[i] as T) ?? []) {
        if (j < blo) continue;
        if (j >= bhi) break;
        const k = (j2len.get(j - 1) ?? 0) + 1;
        newj2len.set(j, k);
        if (k > bestsize) {
          besti = i - k + 1;
          bestj = j - k + 1;
          bestsize = k;
        }
      }
      j2len = newj2len;
    }
    // Extend with equal elements the junk-free pass could not see (popular ones). There is no `bjunk`, so the two
    // junk-only extension loops of CPython never run.
    while (besti > alo && bestj > blo && a[besti - 1] === b[bestj - 1]) {
      besti--;
      bestj--;
      bestsize++;
    }
    while (besti + bestsize < ahi && bestj + bestsize < bhi && a[besti + bestsize] === b[bestj + bestsize]) bestsize++;
    return [besti, bestj, bestsize];
  }

  /** `get_matching_blocks()`: non-adjacent blocks in order, ending with the `(len(a), len(b), 0)` sentinel. */
  getMatchingBlocks(): MatchingBlock[] {
    if (this.blocks) return this.blocks;
    const la = this.a.length;
    const lb = this.b.length;
    const queue: [number, number, number, number][] = [[0, la, 0, lb]];
    const found: MatchingBlock[] = [];
    for (let item = queue.pop(); item; item = queue.pop()) {
      const [alo, ahi, blo, bhi] = item;
      const x = this.findLongestMatch(alo, ahi, blo, bhi);
      const [i, j, k] = x;
      if (!k) continue;
      found.push(x);
      if (alo < i && blo < j) queue.push([alo, i, blo, j]);
      if (i + k < ahi && j + k < bhi) queue.push([i + k, ahi, j + k, bhi]);
    }
    found.sort((p, q) => p[0] - q[0] || p[1] - q[1] || p[2] - q[2]);
    const merged: MatchingBlock[] = [];
    let [i1, j1, k1] = [0, 0, 0];
    for (const [i2, j2, k2] of found) {
      if (i1 + k1 === i2 && j1 + k1 === j2) k1 += k2;
      else {
        if (k1) merged.push([i1, j1, k1]);
        [i1, j1, k1] = [i2, j2, k2];
      }
    }
    if (k1) merged.push([i1, j1, k1]);
    merged.push([la, lb, 0]);
    this.blocks = merged;
    return merged;
  }

  /** `get_opcodes()`: `[tag, i1, i2, j1, j2]` turning a into b. */
  getOpcodes(): Opcode[] {
    const answer: Opcode[] = [];
    let i = 0;
    let j = 0;
    for (const [ai, bj, size] of this.getMatchingBlocks()) {
      const tag = i < ai && j < bj ? 'replace' : i < ai ? 'delete' : j < bj ? 'insert' : null;
      if (tag) answer.push([tag, i, ai, j, bj]);
      i = ai + size;
      j = bj + size;
      if (size) answer.push(['equal', ai, i, bj, j]);
    }
    return answer;
  }

  /** `ratio()`: `2.0 * matches / (len(a) + len(b))`, 1.0 when both are empty. */
  ratio(): number {
    const matches = this.getMatchingBlocks().reduce((sum, block) => sum + block[2], 0);
    const length = this.a.length + this.b.length;
    return length ? (2.0 * matches) / length : 1.0;
  }
}
