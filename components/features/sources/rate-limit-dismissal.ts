/** Cookie that remembers the 429 the user closed the banner for (its time in ms): a newer block shows the banner again. */
export const RATE_LIMIT_DISMISSED_COOKIE = 'rate-limit-dismissed';
/** The cookie only has to outlive the hour a block counts as recent. */
export const RATE_LIMIT_DISMISSED_MAX_AGE_S = 24 * 60 * 60;
