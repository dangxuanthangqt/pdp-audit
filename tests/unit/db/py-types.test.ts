import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { odooProducts, PY_TYPES, isPyType, type PyType } from '@/lib/db/schema/odoo';
import { useTempDb } from './helpers/temp-db';

const GOLDEN = path.join(process.cwd(), 'tests', 'fixtures', 'golden');
const FIXTURES = ['product-inputs-sample.jsonl', 'signoff-fingerprints.jsonl', path.join('html-samples-small', 'parsed.json')];

/** Every `python_types` map found anywhere in a parsed fixture value (flattened: path -> type name). */
function collectTypeMaps(value: unknown, out: Record<string, string>[] = []): Record<string, string>[] {
  if (Array.isArray(value)) value.forEach((v) => collectTypeMaps(v, out));
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (k !== 'python_types') collectTypeMaps(v, out);
      else if (v && typeof v === 'object') {
        const maps = Object.values(v).some((x) => x && typeof x === 'object') ? Object.values(v) : [v]; // {product, odoo} or flat
        for (const m of maps) if (m && typeof m === 'object') out.push(m as Record<string, string>);
      }
    }
  }
  return out;
}

function readFixture(file: string): unknown[] {
  const text = fs.readFileSync(path.join(GOLDEN, file), 'utf8');
  return file.endsWith('.jsonl') ? text.split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [JSON.parse(text)];
}

describe('PyType vocabulary matches the golden fixtures', () => {
  it('is exactly the names Python type_name() writes: int, float, str, bool, None', () => {
    expect([...PY_TYPES]).toEqual(['int', 'float', 'str', 'bool', 'None']);
    expect(isPyType('None')).toBe(true);
    expect(isPyType('none')).toBe(false); // the old spelling
    expect(isPyType('datetime')).toBe(false);
    expect(isPyType(undefined)).toBe(false);
  });

  it('every type name in every committed fixture is a PyType, and all five occur', () => {
    const seen = new Set<string>();
    let maps = 0;
    for (const file of FIXTURES) {
      for (const map of collectTypeMaps(readFixture(file))) {
        maps++;
        for (const [key, type] of Object.entries(map)) {
          expect(isPyType(type), `${file}: ${key} -> ${type}`).toBe(true);
          seen.add(type);
        }
      }
    }
    expect(maps).toBeGreaterThan(100);
    expect([...seen].sort()).toEqual([...PY_TYPES].sort());
  });

  it('fixtures key bundle components by path (components[0].qty, odoo.components[0].qty), and float / None quantities exist', () => {
    const keys = new Set<string>();
    const qtyTypes = new Set<string>();
    for (const map of [...collectTypeMaps(readFixture('signoff-fingerprints.jsonl')), ...collectTypeMaps(readFixture('product-inputs-sample.jsonl'))]) {
      for (const [key, type] of Object.entries(map)) {
        keys.add(key);
        if (/(^|\.)components\[\d+\]\.qty$/.test(key)) qtyTypes.add(type);
      }
    }
    expect(keys.has('components[0].qty')).toBe(true); // product-inputs: python_types.odoo
    expect(keys.has('odoo.components[0].qty')).toBe(true); // signoff snapshot: odoo.* / site.*
    expect([...qtyTypes].sort()).toEqual(['None', 'float', 'int']);
  });
});

describe('odoo_products.data_types', () => {
  const temp = useTempDb();

  it('stores a path -> PyType map and reads it back unchanged', () => {
    const { db } = temp.open();
    const dataTypes: Record<string, PyType> = {
      retail_price: 'float',
      unit_count: 'int',
      occasion: 'None',
      'components[0].qty': 'float',
      'components[1].sku': 'str',
    };
    db.insert(odooProducts).values({ sku: 'A1', data: { retail_price: 19 }, dataTypes }).run();
    expect(db.select().from(odooProducts).get()?.dataTypes).toEqual(dataTypes);
  });
});
