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
  /** ReasonField: where the reason is written (the text has the limit in it already). */
  reasonHint?: string;
  /** ConfirmChangeDialog: the line above the red button, the conflict state (title, text, button) and the refusals of the server. */
  removingTitle?: string;
  conflictTitle?: string;
  conflictBody?: string;
  conflictAction?: string;
  applyErrors?: Partial<Record<ApplyMessageKey, string>>;
}
