import { useTranslations } from 'next-intl';
import { formatInteger } from '@/i18n/format-integer';
import { ageParts } from '@/lib/ui/relative-time';

/** The age of `from` at `now` in the UI language: "vừa xong", "5 phút trước" / "just now", "5 minutes ago". */
export function useRelativeAge(): (from: Date, now: Date) => string {
  const t = useTranslations('common.relativeTime');
  return (from, now) => {
    const { unit, count } = ageParts(from, now);
    return t(unit, { n: count, shown: formatInteger(count) });
  };
}
