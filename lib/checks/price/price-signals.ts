// `price_signals` (Python `PriceChecker._signals`): secondary signals that should agree with Odoo.

import { checkResult, MANUAL, PASS, type CheckResult } from '@/lib/checks/model';
import { SIGNALS } from '@/lib/domain/check-items';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import type { CheckProduct } from '@/lib/domain/product';
import { pySearch } from '@/lib/py-compat/regex-match';
import { pySorted } from '@/lib/py-compat/sorting';
import { pyLen } from '@/lib/py-compat/str-methods';
import { pyReEscape, pyRegex } from '@/lib/py-compat/unicode-regex';
import { isNotSetValue, licenseName } from '@/lib/sources/odoo-fields';
import { pyStr, pyTruthy } from '@/lib/py-compat/py-repr';
import { plushpopRemovableOdoo, type PriceCore } from './price-core';
import { REMOVABLE_KEY } from './price-text';

/** `x or 'none'` in an f-string. */
const orNone = (v: unknown): string => (pyTruthy(v) ? pyStr(v) : 'none');

/** The regex `_signals` builds per license name (price.py:665): the name followed by ™/®. */
export const titleLicensePattern = (n: string): string => `\\b${pyReEscape(n)}\\s*[™®]`;

/** First license name (longest first) written in the title with ™/® right after it. */
function titleLicenseHit(c: PriceCore, title: string): string | null {
  for (const n of pySorted(c.licenseNames, { key: pyLen, reverse: true })) {
    if (pySearch(pyRegex(titleLicensePattern(n)), title)) return n;
  }
  return null;
}

export function priceSignals(c: PriceCore, prod: CheckProduct, odoo: OdooProduct, cfg: string | null): CheckResult {
  const notes: string[] = [];
  const checked: string[] = [];
  const lname = licenseName(odoo);
  const mf = pyTruthy(prod.metafields) ? prod.metafields! : {};
  if (Object.hasOwn(mf, 'license_property')) {
    checked.push('PDP license_property');
    const mprop = mf.license_property;
    const mlic = isNotSetValue(mprop) ? null : mprop;
    if (pyTruthy(mlic) !== pyTruthy(lname)) {
      notes.push(`License flag mismatch: Odoo x_taxonomy_license = ${lname || 'none'}, PDP license_property = ${orNone(mprop)}`);
    }
  }
  if (!lname) {
    checked.push('title ™ license names');
    const hit = titleLicenseHit(c, prod.title || '');
    if (hit) notes.push(`License flag mismatch: title mentions '${hit}™' but Odoo x_taxonomy_license is empty`);
  }
  if (cfg === 'Plushpop Card') { // sentiment-set descriptions don't carry the sentence, so only single cards
    const rem = plushpopRemovableOdoo(c, odoo);
    const desc = (prod.description_text || '').toLowerCase().includes(REMOVABLE_KEY);
    checked.push('removable plush: Odoo type vs description');
    if (rem !== null && rem !== desc) {
      notes.push(`Removable plush: Odoo type says ${rem ? 'removable' : 'standard'}, ` +
        `description ${desc ? 'has' : 'lacks'} 'Slide out your character…' – price uses Odoo`);
    }
  }
  return checkResult(SIGNALS, notes.length ? MANUAL : PASS, notes.join('; '), {
    site_value: '', rule_text: 'Secondary signals agree with Odoo', basis: checked,
  });
}
