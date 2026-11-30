// Done fingerprints byte-identical to Python: every case of signoff-fingerprints.jsonl (synthetic edge cases + real
// products) gives the same json.dumps text, the same sha256 and the same stored snapshot text; diff texts of
// signoff-diff-cases.json are reproduced word for word.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { diff } from '@/lib/signoff/diff';
import { fingerprint, fingerprintText, pyDefaultStr, storedSnapshotText } from '@/lib/signoff/fingerprint';
import { parsePyJson, parseStoredSnapshot, snapshot, typeSnapshot, UntypedOdooNumberError, type Snapshot } from '@/lib/signoff/snapshot';
import type { PythonTypes } from '@/lib/py-compat/py-types';
import { PyFloat } from '@/lib/py-compat/py-float';

const GOLDEN = path.join(process.cwd(), 'tests', 'fixtures', 'golden');

interface FpCase {
  id: string; snap: unknown; python_types: PythonTypes; json_dumps_text: string; stored_snapshot_text: string; sha256: string;
}
const cases = fs.readFileSync(path.join(GOLDEN, 'signoff-fingerprints.jsonl'), 'utf8').split('\n').filter(Boolean)
  .map((l) => parsePyJson(l) as FpCase); // the fixture keeps Python's number text: 19.0 stays a float, 2**60 exact

/** An object whose Python `str()` is `text` (datetime.date, Decimal): `default=str` → String(v). */
class PyStrOf {
  constructor(private readonly text: string) {}
  toString(): string {
    return this.text;
  }
}

/** Fixture `snap` → the Python value: `{"$py": ...}` tags back to a tuple (list) or an object with that str(). */
function pythonValue(c: FpCase): Snapshot {
  const untag = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(untag);
    if (v && typeof v === 'object' && !(v instanceof PyFloat)) {
      const o = v as Record<string, unknown>;
      if (typeof o.$py === 'string') return o.$py === 'tuple' ? (o.value as unknown[]).map(untag) : new PyStrOf(String(o.value));
      return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, untag(x)]));
    }
    return v;
  };
  return untag(c.snap) as Snapshot;
}

describe('signoff fingerprint = Python sha256(json.dumps(snap, sort_keys, ensure_ascii=False, default=str))', () => {
  it('has the 53 golden cases', () => expect(cases.length).toBe(53));

  it.each(cases.map((c) => [c.id, c] as const))('%s', (_id, c) => {
    const snap = pythonValue(c);
    expect(fingerprintText(snap)).toBe(c.json_dumps_text);
    expect(fingerprint(snap)).toBe(c.sha256);
    // the stored column text (Python key order) reads back to the same text and the same fingerprint
    const stored = parseStoredSnapshot(c.stored_snapshot_text);
    expect(storedSnapshotText(stored)).toBe(c.stored_snapshot_text);
    expect(fingerprint(stored)).toBe(c.sha256);
  });

  it('default=str for a JS Date is Python str(datetime): local naive "YYYY-MM-DD HH:MM:SS[.ffffff]"', () => {
    expect(pyDefaultStr(new Date(2026, 10, 30, 18, 5, 7))).toBe('2026-11-30 18:05:07');
    expect(pyDefaultStr(new Date(2026, 10, 30, 18, 5, 7, 120))).toBe('2026-11-30 18:05:07.120000');
    const c = cases.find((x) => x.id === 'default-str-datetime')!;
    const snap = pythonValue(c);
    snap.odoo.front_end_name = new Date(2026, 10, 30, 18, 5, 7);
    expect(fingerprint(snap)).toBe(c.sha256);
  });
});

describe('typeSnapshot: Python types from the DB columns and odoo_products.data_types', () => {
  const prod = {
    handle: 'h', sku: 'LP1', title: 'Sample Card', price: 19, compare_at_price: null, flash_sale: null,
    description_text: 'A pop-up card.\nCover: Hello\nInside: World', cover_text: 'Hello', inside_text: 'World',
    image_urls: ['https://cdn.example/a.jpg?v=1', 'https://cdn.example/b.jpg?v=1'],
    odoo: { product_configuration: 'Lovepop Card', product_type: 'Card', retail_price: 19, components: [] },
  };

  it('REAL price is a float and the Odoo int stays an int (golden float-whole)', () => {
    const golden = cases.find((c) => c.id === 'float-whole')!;
    const typed = typeSnapshot(snapshot(prod), { retail_price: 'int' });
    expect(fingerprint(typed)).toBe(golden.sha256);
    expect(storedSnapshotText(typed)).toBe(golden.stored_snapshot_text);
  });

  it('an Odoo float is written 19.0 (golden odoo-retail-float shape)', () => {
    const typed = typeSnapshot(snapshot({ ...prod, odoo: { ...prod.odoo, retail_price: 19 } }), { retail_price: 'float' });
    expect(typed.odoo.retail_price).toBeInstanceOf(PyFloat);
    expect(fingerprintText(typed)).toContain('"retail_price": 19.0');
  });

  it('refuses a numeric Odoo field without a recorded type (never "int by value")', () => {
    expect(() => typeSnapshot(snapshot(prod), {}, 'LP1')).toThrow(UntypedOdooNumberError);
    expect(() => typeSnapshot(snapshot(prod), {}, 'LP1')).toThrow(/LP1.*retail_price/);
  });

  it('flash_sale is a bool when known and None when the PDP was not read', () => {
    expect(snapshot({ ...prod, flash_sale: true }).site.flash_sale).toBe(true);
    expect(snapshot(prod).site.flash_sale).toBeNull();
    expect(snapshot({ handle: 'x', odoo: null }).odoo.retail_price).toBeNull();
  });
});

interface DiffCase { id: string; old: unknown; new: unknown; diff: string[] | null }
const diffCases = parsePyJson(fs.readFileSync(path.join(GOLDEN, 'signoff-diff-cases.json'), 'utf8')) as DiffCase[];

describe('signoff.diff texts', () => {
  it.each(diffCases.map((c) => [c.id, c] as const))('%s', (_id, c) => {
    expect(diff(c.old as Snapshot, c.new as Snapshot)).toEqual(c.diff ?? []);
  });

  it('prints Python floats and lists like str(): "Odoo retail_price: 19.0 → 21.5", components repr', () => {
    const a: Snapshot = { site: {}, odoo: { retail_price: new PyFloat(19), components: [{ sku: 'CP1', qty: 2 }] } };
    const b: Snapshot = { site: {}, odoo: { retail_price: new PyFloat(21.5), components: [] } };
    expect(diff(a, b)).toEqual(["Odoo retail_price: 19.0 → 21.5", "Odoo components: [{'sku': 'CP1', 'qty': 2}] → []"]);
    // Python 19 == 19.0: no change
    expect(diff({ site: { price: 19 }, odoo: {} }, { site: { price: new PyFloat(19) }, odoo: {} })).toEqual([]);
  });
});
