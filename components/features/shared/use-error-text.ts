import { useTranslations } from 'next-intl';
import { ClientError } from '@/lib/ui/client-error';

/**
 * Text of a caught error in the UI language: an error the browser side worded itself (a ClientError / ApiError with a
 * code) is translated from `errors.client`; a message the server sent is data and is shown as sent. Not an Error:
 * `errors.client.unknown` when `orUnknown`, else undefined (a toast then has no description).
 */
export function useErrorText(): (error: unknown, orUnknown?: boolean) => string | undefined {
  const t = useTranslations('errors.client');
  return (error, orUnknown = false) => {
    if (error instanceof ClientError && error.code) return t(error.code, error.values);
    if (error instanceof Error) return error.message;
    return orUnknown ? t('unknown') : undefined;
  };
}
