// `shared/thresholds` as data: three optional numbers, typed as text, and the unit's decision.

import { decisionToForm, withDecision, type DecisionForm } from '../profile/form-primitives';
import { numberText } from '../profile/form-text-number';
import type { SharedParams } from '@/lib/rules/standard/schemas-shared';
import { numberEntry } from './shared-form-parts';

export interface ThresholdsForm {
  oldSkuMax: string;
  wreathNewMin: string;
  minParagraphWords: string;
  decision: DecisionForm;
}

export const thresholdsToForm = (v: SharedParams['thresholds']): ThresholdsForm => ({
  oldSkuMax: numberText(v.old_sku_max),
  wreathNewMin: numberText(v.wreath_new_min),
  minParagraphWords: numberText(v.min_paragraph_words),
  decision: decisionToForm(v.decision),
});

export const thresholdsToValue = (f: ThresholdsForm): Record<string, unknown> => ({
  ...numberEntry('old_sku_max', f.oldSkuMax),
  ...numberEntry('wreath_new_min', f.wreathNewMin),
  ...numberEntry('min_paragraph_words', f.minParagraphWords),
  ...withDecision(f.decision),
});
