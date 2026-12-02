// Turns the few fixed phrases stored with the rules (decision provenance in rules/catalog/*.yaml, the reason of change
// sets the app writes itself) into message keys, so English shows English. Anything else is rule data and is shown as
// stored. No next-intl here (lib/ui pattern): callers translate the key.
import { AUTO_SYNC_REASONS_STORED, ORIGINAL_RULES, ORIGINAL_RULES_FILE, SEED_REASON, UPGRADE_REASON_PREFIX } from '@/lib/rules/rule-provenance-phrases';

export type ProvenanceText<K extends string> = { key: K; values?: Record<string, string> } | { raw: string };

/** A business-rule document cited as `PRICING_RULES.md` or `PRICING_RULES.md: what it says`. */
const RULE_DOCUMENT = /^[A-Z][A-Z_]*\.md(?::\s*([\s\S]+))?$/;
/** A note that points at source code (`lib/checks/description.ts#check`): for developers, not for the people reading the page. */
const CODE_PATH = /\blib\/\S+\.tsx?\b/;

export function decisionByText(decidedBy: string): ProvenanceText<'originalRules'> {
  return decidedBy === ORIGINAL_RULES ? { key: 'originalRules' } : { raw: decidedBy };
}

export function decisionSourceText(source: string): ProvenanceText<'originalRulesFile' | 'ruleDocument'> {
  if (source === ORIGINAL_RULES_FILE) return { key: 'originalRulesFile' };
  const doc = RULE_DOCUMENT.exec(source);
  if (!doc) return { raw: source };
  return doc[1] ? { raw: doc[1].trim() } : { key: 'ruleDocument' };
}

export function decisionNoteText(note: string | undefined): string | undefined {
  return note && !CODE_PATH.test(note) ? note : undefined;
}

export function changeReasonText(source: string, reason: string): ProvenanceText<'autoSync' | 'seed' | 'upgrade'> {
  if (source === 'python-sync' && AUTO_SYNC_REASONS_STORED.includes(reason)) return { key: 'autoSync' };
  if (source === 'seed' && reason === SEED_REASON) return { key: 'seed' };
  if (source === 'upgrade' && reason.startsWith(UPGRADE_REASON_PREFIX)) return { key: 'upgrade', values: { summary: reason.slice(UPGRADE_REASON_PREFIX.length) } };
  return { raw: reason };
}
