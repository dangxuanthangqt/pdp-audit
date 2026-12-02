// The phases of the undo screen. The draft is made when the page opens (an undo has nothing to type first), then reviewed
// like any change, then applied; or the server refuses and the screen says why.

import type { CheckResult } from '../review/draft-api-types';
import type { UndoDone } from './undo-done-block';
import type { Refusal } from './undo-refusal';

export type UndoPhase =
  | { phase: 'starting' }
  | { phase: 'review'; check: CheckResult & { draftId: number } }
  | { phase: 'refused'; refusal: Refusal }
  | { phase: 'done'; done: UndoDone };

export const STARTING: UndoPhase = { phase: 'starting' };
