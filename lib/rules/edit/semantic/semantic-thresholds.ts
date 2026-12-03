// The limits of the warnings by meaning (plan 261202-2229 phase 11, open question 5: until the owner answers, the proposal).
// One place, named, so changing "what counts as a big jump" is a one-line edit.

/** A price or a shared number that moved by MORE than this share of its old value is worth a second look (0.5 = half). */
export const JUMP_RATIO = 0.5;

/** A keyword of this many characters or fewer (trimmed) matches too much to be added without a second look. The sentence of SEMANTIC_KEYWORD_SHORT (messages/{vi,en}/rule-issues.json) says "3": change both together. */
export const SHORT_KEYWORD_MAX_LENGTH = 3;

/** The numbers of shared/thresholds the jump warning looks at (the other fields of the unit are not numbers of this kind). */
export const THRESHOLD_FIELDS: readonly string[] = ['old_sku_max', 'wreath_new_min', 'min_paragraph_words'];
