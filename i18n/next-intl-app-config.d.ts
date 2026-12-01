import type { Locale } from './locale-config';
import type messages from '../messages/vi/index.ts';

// Typed keys: `t('shell.metadata.description')` is checked against the Vietnamese catalog; en/index.ts `satisfies` the
// same shape, so a key missing in English fails typecheck (extra keys and ICU arguments: tests/unit/i18n).
declare module 'next-intl' {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof messages;
  }
}
