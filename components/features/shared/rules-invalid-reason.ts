import viErrors from '@/messages/vi/errors.json';

/**
 * Why scan and check buttons are off while a rule is invalid, in the default locale: pages hand it on as a plain string
 * prop (`disabledReason`). JobLauncher recognises it and shows `errors.rules.invalidReason` in the UI language instead.
 * A plain module, so the client JobLauncher does not import rule-status.tsx (which loads the rules on the server).
 */
export const RULES_INVALID_REASON = viErrors.rules.invalidReason;
