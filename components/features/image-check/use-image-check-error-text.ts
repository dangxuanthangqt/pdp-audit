import { useTranslations } from 'next-intl';
import { useErrorText } from '@/components/features/shared/use-error-text';
import { ImageCheckAnswerError } from './image-check-api';

/** useErrorText plus the image-check API's own wrong-shape errors (`imageCheck.errors.*`), in the UI language. */
export function useImageCheckErrorText(): (error: unknown, orUnknown?: boolean) => string | undefined {
  const t = useTranslations('imageCheck.errors');
  const errorText = useErrorText();
  return (error, orUnknown = false) => (error instanceof ImageCheckAnswerError ? t(error.answer) : errorText(error, orUnknown));
}
