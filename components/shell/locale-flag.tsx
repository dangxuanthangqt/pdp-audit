import type { Locale } from '@/i18n/locale-config';

// Inline SVG flags: the flag emoji render as the letters "VN" / "GB" on Windows, so they cannot be used. Decorative only
// (aria-hidden): the button's name already says the language, and the code stays visible next to the flag.
const FLAG_CLASS = 'h-3.5 w-5 shrink-0 rounded-[2px] ring-1 ring-black/10';

function VietnamFlag() {
  return (
    <svg viewBox="0 0 30 20" aria-hidden="true" focusable="false" className={FLAG_CLASS}>
      <rect width="30" height="20" fill="var(--flag-vn-red)" />
      <polygon fill="var(--flag-vn-star)" points="15,4 16.76,9.17 22.23,9.27 17.86,12.58 19.45,17.83 15,14.7 10.55,17.83 12.14,12.58 7.77,9.27 13.24,9.17" />
    </svg>
  );
}

function UnitedKingdomFlag() {
  return (
    <svg viewBox="0 0 60 40" aria-hidden="true" focusable="false" className={FLAG_CLASS}>
      <rect width="60" height="40" fill="var(--flag-uk-blue)" />
      <path d="M0,0 60,40 M60,0 0,40" stroke="var(--flag-uk-white)" strokeWidth="8" />
      <path d="M0,0 60,40 M60,0 0,40" stroke="var(--flag-uk-red)" strokeWidth="3" />
      <path d="M30,0 V40 M0,20 H60" stroke="var(--flag-uk-white)" strokeWidth="13" />
      <path d="M30,0 V40 M0,20 H60" stroke="var(--flag-uk-red)" strokeWidth="8" />
    </svg>
  );
}

export function LocaleFlag({ locale }: { locale: Locale }) {
  return locale === 'vi' ? <VietnamFlag /> : <UnitedKingdomFlag />;
}
