// The real rules against the old loaders (compile, order, normalisations) are the equivalence gate's job, through the
// database: standard-equivalence.test.ts. Here: the model survives the JSON round trip that every storage uses.
import { describe, expect, it } from 'vitest';
import { formatIssue } from '@/lib/rules/rule-issue';
import { compileStandardRules } from '@/lib/rules/standard/compile-standard-rules';
import { parseStandardRuleData } from '@/lib/rules/standard/parse-standard-units';
import type { StandardRuleData } from '@/lib/rules/standard/standard-rule-data';
import { dump } from './legacy-rule-files-ordered-dump';
import { realModel } from './rule-tables-test-db';
import { minimalModel } from './standard-minimal-fixture';

describe('the model survives a JSON round trip (how phase 03 stores it): same model, same compile, same order', () => {
  const roundTrip = (data: StandardRuleData): StandardRuleData => {
    const res = parseStandardRuleData(JSON.parse(JSON.stringify(data)) as { productTypes: unknown; shared: unknown });
    if ('issues' in res) throw new Error(res.issues.map(formatIssue).join('\n'));
    return res.value;
  };

  it.each([
    ['the real rules (imported from the Python copies)', realModel],
    ['the minimal fixture', minimalModel],
  ])('%s', (_name, load) => {
    const data = load();
    const back = roundTrip(data);
    expect(back).toStrictEqual(data);
    expect(dump(back)).toEqual(dump(data));
    expect(dump(compileStandardRules(back))).toEqual(dump(compileStandardRules(data)));
  });
});
