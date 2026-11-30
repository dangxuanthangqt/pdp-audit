// N8 duplicate titles and N9 title vs Odoo front-end name (Python `NameIndex`, `NameChecker.duplicate`,
// `NameChecker.odoo_name`, `char_diff`).

import { checkResult, FAIL, MANUAL, money, PASS, type CheckResult } from '@/lib/checks/model';
import { N_DUPLICATE, N_ODOO } from '@/lib/domain/check-items';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import type { CheckProduct } from '@/lib/domain/product';
import { casefold } from '@/lib/py-compat/casefold';
import { SequenceMatcher } from '@/lib/py-compat/difflib';
import { pySorted } from '@/lib/py-compat/sorting';
import { pyStrip } from '@/lib/py-compat/str-methods';
import { isNotSetValue } from '@/lib/sources/odoo-fields';
import { pyStr, pyTruthy } from '@/lib/py-compat/py-repr';
import { normSpace, normTitle } from './name-text';

/** Catalog-wide data for N8: handles per normalized title, and each handle's SKU and price. */
export class NameIndex {
  readonly ready: boolean;
  readonly byTitle = new Map<string, string[]>();
  readonly info = new Map<string, { sku: string | null; price: number | null }>();

  constructor(opts: { ready?: boolean } = {}) {
    this.ready = opts.ready ?? true;
  }

  add(handle: string, title: string, sku: string | null = null, price: number | null = null): void {
    const key = casefold(normTitle(title));
    const list = this.byTitle.get(key);
    if (list) list.push(handle);
    else this.byTitle.set(key, [handle]);
    this.info.set(handle, { sku, price });
  }
}

export function duplicate(index: NameIndex | null, prod: CheckProduct): CheckResult {
  const title = prod.title || '';
  if (index === null || !index.ready) {
    return checkResult(N_DUPLICATE, MANUAL, "Catalog index missing – run 'refresh-catalog'", { site_value: title });
  }
  const same = index.byTitle.get(casefold(normTitle(title))) ?? [];
  const others = pySorted(new Set(same.filter((h) => h !== prod.handle)));
  if (!others.length) return checkResult(N_DUPLICATE, PASS, '', { site_value: title, rule_text: 'Unique title across the site' });
  const who = (h: string): string => {
    const i = index.info.get(h);
    const parts = [i?.sku || 'no SKU'];
    if (i?.price !== null && i?.price !== undefined) parts.push(money(i.price));
    return `${parts.join(' · ')} (/products/${h})`;
  };
  const n = others.length;
  const reason = `${n === 1 ? 'Another product has' : `${n} other products have`} exactly the same title: ${others.map(who).join('; ')}`;
  return checkResult(N_DUPLICATE, FAIL, reason, { site_value: title, rule_text: 'Unique title across the site', detail: { handles: others } });
}

export type CharDiffOp = [tag: 'equal' | 'replace' | 'delete' | 'insert', a: string, b: string];

/** `char_diff(a, b)`: [[op, odoo_text, site_text], ...] by code point, autojunk off. */
export function charDiff(a: string, b: string): CharDiffOp[] {
  const [ca, cb] = [Array.from(a), Array.from(b)];
  return new SequenceMatcher(ca, cb, { autojunk: false })
    .getOpcodes()
    .map(([op, i1, i2, j1, j2]) => [op, ca.slice(i1, i2).join(''), cb.slice(j1, j2).join('')]);
}

export function odooName(title: string, odoo: OdooProduct): CheckResult {
  const raw: unknown = odoo.front_end_name;
  if (!pyTruthy(raw) || isNotSetValue(pyStrip(pyStr(raw)))) {
    return checkResult(N_ODOO, MANUAL, 'Odoo front-end name is empty', { site_value: title, rule_text: 'Odoo x_front_end_name_edit' });
  }
  const fe = pyStr(raw);
  if (normTitle(fe) === normTitle(title)) return checkResult(N_ODOO, PASS, '', { site_value: title, rule_text: `Odoo: '${fe}'` });
  return checkResult(N_ODOO, FAIL, `Odoo: '${normSpace(fe)}', site: '${normSpace(title)}' – sync issue?`,
    { site_value: title, rule_text: `Odoo: '${fe}'`, detail: { diff: charDiff(normTitle(fe), normTitle(title)) } });
}
