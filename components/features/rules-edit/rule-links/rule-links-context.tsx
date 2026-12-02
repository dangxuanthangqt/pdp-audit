'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { RuleLinkMap } from '@/lib/rules/locate/rule-links-for-rows';

const NONE: RuleLinkMap = {};
const RuleLinksContext = createContext<RuleLinkMap>(NONE);

/** The links of the rows a table shows, so the cells need no prop drilling; a page that gives none (the season page) shows no chip. */
export function RuleLinksProvider({ value, children }: { value: RuleLinkMap | null; children: ReactNode }) {
  return <RuleLinksContext.Provider value={value ?? NONE}>{children}</RuleLinksContext.Provider>;
}

export const useRuleLinks = (): RuleLinkMap => useContext(RuleLinksContext);
