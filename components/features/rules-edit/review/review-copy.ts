// The words of the review blocks that were written for a FILE ("Bỏ tệp này", "Kiểm lại tệp", "cùng tên tệp") and need other
// words on another screen (the profile form: "a change", not "a file"). Every field is optional: the blocks fall back to the
// import screen's words, so /rules/import reads exactly as before when no `copy` is given. Plain strings, already in the UI
// language (the caller translates), so these blocks hold no second catalog.

import type { ApplyMessageKey } from './apply-error-text';
import type { ImpactFailedCode } from './impact-view-model';

export interface ReviewCopy {
  /** DiffSummary: the button that drops the draft, and its failure line. */
  discard?: string;
  discardFailed?: string;
  /** ImpactPanel: the button that works the impact out again, the "longer than usual" text, the sentence of a failed impact by code. */
  recheck?: string;
  slowBody?: string;
  impactCodes?: Partial<Record<ImpactFailedCode, string>>;
  /** ReasonField: the label ("Lý do thay đổi"), and where the reason is written (the text has the limit in it already). */
  reasonLabel?: string;
  reasonHint?: string;
  /** ConfirmChangeDialog: the line above the red button, the conflict state (title, text, button) and the refusals of the server. */
  removingTitle?: string;
  conflictTitle?: string;
  conflictBody?: string;
  conflictAction?: string;
  applyErrors?: Partial<Record<ApplyMessageKey, string>>;
  /** ConfirmChangeDialog: its title, the apply button, and the red apply button of a change that deletes profiles (the text has the number in it already). */
  title?: string;
  applyLabel?: string;
  applyRemovingLabel?: string;
}

/** What ProfileReviewSteps itself says (its two panels and the apply step), on top of the words of the blocks it holds. */
export interface ReviewStepsCopy extends ReviewCopy {
  applyPanel?: string;
  intro?: string;
  /** The button that opens the confirm dialog, and the two sentences that say why it is locked. */
  openLabel?: string;
  waitImpact?: string;
  lockedStale?: string;
}
