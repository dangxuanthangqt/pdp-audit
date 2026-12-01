// YAML anchors of the Python files carry meaning the loaded values lose. naming_rules.yaml shares one pattern list
// between configurations (`Plushpop & Sentiment Card: &sentiment {...}`, `Lovepop & Sentiment Card: *sentiment`): the
// model keeps that as a named pattern set in shared/naming (name = anchor) used by every one of them.
// retail_prices.yaml shares the Advent prices (`&advent` / `*advent`): the model copies the prices and says so in a
// note. Only an anchor or alias that is a whole configuration value is understood; any other alias is refused.

import { isAlias, isMap, isScalar, parseDocument, visit } from 'yaml';
import type { RuleIssue } from '../rule-issue';
import type { NamingRules } from '../rule-sets';
import { importError, SOURCE_SHAPE_UNKNOWN } from './import-issues';

export interface ConfigurationAnchors {
  /** Anchor name → the configuration whose value defines it. */
  readonly owners: ReadonlyMap<string, string>;
  /** Configuration → the anchor its value defines or uses. */
  readonly anchorOf: ReadonlyMap<string, string>;
  /** Configurations whose value is an alias. */
  readonly aliases: ReadonlySet<string>;
}

export function readConfigurationAnchors(text: string, file: string, issues: RuleIssue[]): ConfigurationAnchors {
  const owners = new Map<string, string>();
  const anchorOf = new Map<string, string>();
  const aliases = new Set<string>();
  const shape = (message: string) => issues.push(importError(SOURCE_SHAPE_UNKNOWN, file, 'configurations', message));
  const doc = parseDocument(text, { version: '1.2', schema: 'core' });
  const configurations = doc.get('configurations', true);
  let configurationAliases = 0;
  if (isMap(configurations)) {
    for (const pair of configurations.items) {
      const cfg = isScalar(pair.key) ? String(pair.key.value) : String(pair.key);
      const value = pair.value;
      if (isAlias(value)) {
        configurationAliases++;
        aliases.add(cfg);
        anchorOf.set(cfg, value.source);
      } else if (value && typeof value === 'object' && 'anchor' in value && typeof value.anchor === 'string') {
        const other = owners.get(value.anchor);
        if (other !== undefined) shape(`anchor &${value.anchor} is defined twice (${JSON.stringify(other)} and ${JSON.stringify(cfg)})`);
        owners.set(value.anchor, cfg);
        anchorOf.set(cfg, value.anchor);
      }
    }
  }
  let allAliases = 0;
  visit(doc, { Alias: () => void allAliases++ });
  if (allAliases !== configurationAliases) shape('an alias (*name) that is not a whole configuration value: the importer cannot keep its meaning');
  for (const cfg of aliases) {
    if (!owners.has(anchorOf.get(cfg)!)) shape(`${JSON.stringify(cfg)} uses *${anchorOf.get(cfg)}, which no configuration defines`);
  }
  return { owners, anchorOf, aliases };
}

export interface NamingPatternSets {
  /** shared/naming `pattern_sets` (anchor name → its patterns). */
  readonly sets: Record<string, { patterns: string[] }>;
  /** Configuration → the pattern set its name rule uses. */
  readonly setOf: ReadonlyMap<string, string>;
}

/** Pattern sets of naming_rules.yaml: an anchored name rule must be a plain `{patterns}` (no note, no rule). */
export function namingPatternSets(anchors: ConfigurationAnchors, naming: NamingRules, file: string, issues: RuleIssue[]): NamingPatternSets {
  const sets: Record<string, { patterns: string[] }> = {};
  for (const [anchor, cfg] of anchors.owners) {
    const rule = naming.configurations[cfg];
    const keys = rule ? Object.keys(rule) : [];
    if (!rule?.patterns || keys.length !== 1) {
      issues.push(importError(SOURCE_SHAPE_UNKNOWN, file, 'configurations', `anchor &${anchor} on ${JSON.stringify(cfg)} must hold only patterns (found ${keys.join('+') || 'nothing'})`));
      continue;
    }
    sets[anchor] = { patterns: [...rule.patterns] };
  }
  const setOf = new Map([...anchors.anchorOf].filter(([, anchor]) => Object.hasOwn(sets, anchor)));
  return { sets, setOf };
}

/** retail_prices.yaml: configuration whose prices are an alias → the configuration it copies. */
export function copiedPrices(anchors: ConfigurationAnchors): ReadonlyMap<string, string> {
  return new Map([...anchors.aliases].flatMap((cfg) => {
    const owner = anchors.owners.get(anchors.anchorOf.get(cfg)!);
    return owner === undefined ? [] : [[cfg, owner] as const];
  }));
}
