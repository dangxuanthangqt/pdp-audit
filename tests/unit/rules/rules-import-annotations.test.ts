// The importer is strict: rules:check is clean on this checkout, and each fault below stops it with a message that
// says what to change (a renamed configuration in the annotations, an item that no longer exists, a shape outside
// the phase 02 survey, a configuration in two Cover/Inside lists, two configurations with one slug). A new
// configuration without a display group is only a warning. Keyed lists keep the Python file order.
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { importRulesFromPythonCopies } from '@/lib/rules/import/import-rules-from-python-copies';
import { formatIssue } from '@/lib/rules/rule-issue';
import { checkRulesImport } from '@/scripts/rules-sync/check-rules-import';
import { editFile, useTempRulesProject } from './rules-import-temp-project';

const lines = (root: string) => importRulesFromPythonCopies(root).issues.map((i) => `${i.code} ${formatIssue(i)}`);

describe('rules:check on this checkout', () => {
  it('exit 0, no issue at all (every configuration grouped, every annotation lands)', () => {
    const out = checkRulesImport(process.cwd());
    expect(out.lines).toEqual(['rules:check: OK (72 product types, 8 shared units)']);
    expect(out.code).toBe(0);
  });

  it('keyed lists keep the file order: trademarks [{word, form}], recipients [{recipient, words}]', () => {
    const { shared } = importRulesFromPythonCopies(process.cwd()).data!;
    expect(shared.naming.trademarks!.slice(0, 2)).toEqual([
      { word: 'Loooooong Card', form: 'Loooooong Card™' },
      { word: 'HeartFelt Charm Card', form: 'HeartFelt Charm Card™' },
    ]);
    expect(shared.recipients.recipients![0]).toEqual({ recipient: 'Any mom', words: ['Mom', 'Mother'] });
    expect(shared.recipients.language_prefixes).toEqual([{ value: 'Spanish', decision: expect.objectContaining({ decided_by: 'Vi', decided_on: '2026-11-13' }) }]);
  });
});

describe('refused with a message saying what to fix', () => {
  const temp = useTempRulesProject();
  const at = (root: string, file: string) => path.join(root, file);

  it('a configuration renamed in the annotations: rules:check exit 1 naming the entry and the fix', () => {
    const root = temp.project();
    editFile(at(root, 'rules-sync/annotations.yaml'), '    Playpop Explorers:\n      name:', '    Playpop Explorer:\n      name:');
    const out = checkRulesImport(root);
    expect(out.code).toBe(1);
    expect(out.lines.join('\n')).toContain(
      'ERROR ANNOTATION_INVALID rules-sync/annotations.yaml › decisions.product_types: "Playpop Explorer" is not a configuration of the source files: fix the name or remove the entry (edit rules-sync/annotations.yaml)',
    );
  });

  it('an annotated item that no longer exists, two packs matched by one key, a not-sold price that is not null', () => {
    const root = temp.project();
    const ann = at(root, 'rules-sync/annotations.yaml');
    editFile(ann, 'price.title_variants[keyword=Grand Bouquet]: { decided_by: Vi, decided_on: 2026-11-12, source: retail_prices.yaml, note: \'Grand Bouquet: no own configuration, own price; price = current site price\' }\n      price.manual_prices', 'price.title_variants[keyword=Platinum]: { decided_by: Vi, source: x }\n      price.manual_prices');
    editFile(ann, '    Lovepop Card Pack:\n      price.packs[size=3]:', '    Light & Music Card Pack:\n      price.packs[size=3]:');
    editFile(ann, 'Flower Bud Bouquet: [price.prices.non_license]', 'Flower Bud Bouquet: [price.prices.license]');
    expect(lines(root)).toEqual([
      'ANNOTATION_INVALID rules-sync/annotations.yaml › not_sold.Flower Bud Bouquet: price.prices.license: only a price that is null in the source file can be not-sold (edit rules-sync/annotations.yaml)',
      'ANNOTATION_INVALID rules-sync/annotations.yaml › decisions.product_types.Bouquet & Sentiment Card: price.title_variants[keyword=Platinum]: no such element (edit rules-sync/annotations.yaml)',
      'ANNOTATION_INVALID rules-sync/annotations.yaml › decisions.product_types.Light & Music Card Pack: price.packs[size=3]: 2 elements match: add a key field (edit rules-sync/annotations.yaml)',
    ]);
  });

  it('a retail shape outside the survey; a configuration in two Cover/Inside lists', () => {
    const root = temp.project();
    editFile(at(root, 'rules/retail_prices.yaml'), 'Gift Card Holder:            { prices: { non_license: 20, license: null } }', 'Gift Card Holder:            { method: mode, prices: { non_license: 20, license: null } }');
    editFile(at(root, 'rules/description_rules.yaml'), 'cover_inside_exempt:\n  - Ornament Card', 'cover_inside_exempt:\n  - Lovepop Card\n  - Ornament Card');
    const res = importRulesFromPythonCopies(root);
    expect(res.data).toBeNull();
    expect(res.issues.map((i) => `${i.code} ${formatIssue(i)}`)).toEqual([
      'COVER_INSIDE_CONFLICT product-types/lovepop-card › description.cover_inside: in more than one Cover/Inside list (cover_inside_exempt, cover_inside_old_exempt): decide which one in the original rule file',
      'SOURCE_SHAPE_UNKNOWN product-types/gift-card-holder › price: retail rule shape method=mode+prices is not in the surveyed table (extend the survey, the model and the importer first)',
    ]);
  });

  it('a new configuration whose slug is taken: both names in the message', () => {
    const root = temp.project();
    editFile(at(root, 'rules/retail_prices.yaml'), 'configurations:\n', 'configurations:\n  Lovepop-Card: { prices: { non_license: 9, license: null } }\n');
    editFile(at(root, 'rules/naming_rules.yaml'), 'configurations:\n', 'configurations:\n  Lovepop-Card: { patterns: ["{name} Card"] }\n');
    expect(lines(root)).toContain('DUPLICATE_CONFIGURATION product-types/lovepop-card › configuration: "Lovepop-Card" and "Lovepop Card" have the same slug "lovepop-card": rename one in Odoo and Python');
  });
});

describe('not refused', () => {
  const temp = useTempRulesProject();

  it('a new configuration without a display group: ungrouped + a warning, the model is still made', () => {
    const root = temp.project();
    editFile(path.join(root, 'rules/retail_prices.yaml'), 'configurations:\n', 'configurations:\n  Brand New Card: { prices: { non_license: 9, license: null } }\n');
    editFile(path.join(root, 'rules/naming_rules.yaml'), 'configurations:\n', 'configurations:\n  Brand New Card: { patterns: ["{name} Brand New Card"] }\n');
    const res = importRulesFromPythonCopies(root);
    expect(res.issues.map((i) => `${i.severity} ${i.code} ${formatIssue(i)}`)).toEqual([
      'warning PROFILE_UNGROUPED product-types/brand-new-card › group: new configuration without a display group: add it to one group in rules-sync/annotations.yaml',
    ]);
    expect(res.data!.productTypes.find((p) => p.configuration === 'Brand New Card')).toMatchObject({ group: 'ungrouped', price: { prices: { non_license: 9, license: 'unknown' } } });
    expect(checkRulesImport(root).code).toBe(0);
  });
});
