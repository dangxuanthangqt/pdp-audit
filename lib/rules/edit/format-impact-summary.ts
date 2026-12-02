// The impact summary as the lines `npm run rules:import -- --dry-run` prints (the developer's CLI, English). Pure.

import type { ImpactSummary } from './impact-summary';

const MAX_TRANSITION_LINES = 20;
const MAX_EXAMPLES_PRINTED = 3;
const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

export function impactLines(s: ImpactSummary): string[] {
  const seconds = (s.ms / 1000).toFixed(1);
  const lines = [`Impact on the checked products (${plural(s.products, 'product')} with results, measured in ${seconds} s):`];
  if (s.changedProducts === 0) {
    lines.push('  no product would change its results');
    return lines;
  }
  const areas = (Object.entries(s.byArea) as [string, number][]).filter(([, n]) => n > 0).map(([area, n]) => `${area} ${n}`).join(', ');
  lines.push(`  ${plural(s.changedProducts, 'product')} would change (${areas})`);
  if (s.doneAffected > 0) lines.push(`  ${s.doneAffected} of them ${s.doneAffected === 1 ? 'is' : 'are'} Done: signed-off products are not checked again by themselves`);
  for (const t of s.transitions.slice(0, MAX_TRANSITION_LINES)) {
    const names = t.examples.slice(0, MAX_EXAMPLES_PRINTED).map((e) => `${e.handle}${e.done ? ' (Done)' : ''}`).join(', ');
    const more = t.count > MAX_EXAMPLES_PRINTED ? ', ...' : '';
    lines.push(`  ${t.from} -> ${t.to}  ${t.item}: ${plural(t.count, 'product')} (e.g. ${names}${more})`);
  }
  if (s.transitions.length > MAX_TRANSITION_LINES) lines.push(`  ... and ${s.transitions.length - MAX_TRANSITION_LINES} more kinds of change`);
  return lines;
}
