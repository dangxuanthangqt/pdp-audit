// "Create profile" from a new configuration: which existing profiles are worth copying. A profile is suggested when it shares
// the first or the last word with the new configuration (`Wrap Pack` → the `… Pack` profiles; `Service-Shipping Charge` →
// `Service-Other`); the last word counts more (it is usually the kind of product). At most `max`, best first, then by name.
// Plain module: the dialog and its tests read it.

export interface TemplateProfile {
  slug: string;
  configuration: string;
}

const wordsOf = (text: string): string[] => text.toLocaleLowerCase('en').split(/[^\p{L}\p{N}]+/u).filter(Boolean);

export function templateSuggestions(configuration: string, profiles: readonly TemplateProfile[], max = 3): TemplateProfile[] {
  const own = wordsOf(configuration);
  if (own.length === 0) return [];
  const [first, last] = [own[0], own[own.length - 1]];
  const scored = profiles.flatMap((p) => {
    const words = wordsOf(p.configuration);
    const score = (words.at(-1) === last ? 2 : 0) + (words[0] === first ? 1 : 0);
    return score > 0 && p.configuration.toLocaleLowerCase('en') !== configuration.toLocaleLowerCase('en') ? [{ p, score }] : [];
  });
  return scored.sort((a, b) => b.score - a.score || a.p.configuration.localeCompare(b.p.configuration, 'en')).slice(0, max).map((s) => s.p);
}
