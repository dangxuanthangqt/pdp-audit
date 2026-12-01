// Browser side of the image-check reads and the Đúng/Sai write (docs/image-check/README.md). Answers are validated, not
// trusted: a wrong shape is an ApiError with a message, never a crash in a component.

import { z } from 'zod';
import { API, ApiError, apiGet, apiSend } from '@/components/features/shared/api-client';
import viImageCheck from '@/messages/vi/image-check.json';

const Count = z.number().int();
export const ImageStatus = z.object({
  collection: z.string(), products: Count, checked: Count, pending: Count, pending_sentiment: Count, pending_other: Count,
  collections: z.array(z.object({ handle: z.string(), label: z.string().nullable(), scanned: z.boolean(), products: Count, pending: Count })),
});
export const BatchInfo = z.object({
  batch: z.string(), dir: z.string(),
  manifest: z.object({ created_at: z.string(), prompt_version: z.string().nullable(), products: Count, images: Count, unique_images: Count, width: Count }).nullable(),
  parts: z.array(z.string()),
  results: z.array(z.object({ file: z.string(), bytes: Count, modified_at: z.string() })),
});
const StatusAnswer = z.object({ status: ImageStatus, batch: BatchInfo.nullable(), prompt_version: z.string() });
export type ImageStatusAnswer = z.infer<typeof StatusAnswer>;
export type BatchSummary = z.infer<typeof BatchInfo>;

/** Which answer had the wrong shape: a key of `imageCheck.errors`, shown in the UI language by useImageCheckErrorText. */
export type ImageCheckAnswer = keyof (typeof viImageCheck)['errors'];

/** An answer of the image-check API that failed validation. `message` is the default-locale (Vietnamese) text. */
export class ImageCheckAnswerError extends ApiError {
  constructor(readonly answer: ImageCheckAnswer, body: unknown) {
    super(viImageCheck.errors[answer], 200, body);
    this.name = 'ImageCheckAnswerError';
  }
}

function parsed<T>(schema: z.ZodType<T>, body: unknown, answer: ImageCheckAnswer): T {
  const r = schema.safeParse(body);
  if (!r.success) throw new ImageCheckAnswerError(answer, body);
  return r.data;
}

/** Progress of a collection and its bubbles, plus its batch folder (`batch` null before the first batch). */
export async function fetchImageStatus(collection: string): Promise<ImageStatusAnswer> {
  const body = await apiGet(`${API.imageStatus}?collection=${encodeURIComponent(collection)}&bubbles=1`);
  return parsed(StatusAnswer, body, 'badStatus');
}

export const CHECK_VERDICTS = ['correct', 'incorrect'] as const;
export type CheckVerdict = (typeof CHECK_VERDICTS)[number];
const FeedbackAnswer = z.object({
  prompt_version: z.string().nullable(), checked_at: z.string().nullable(),
  feedback: z.record(z.string(), z.object({ verdict: z.enum(CHECK_VERDICTS), note: z.string().nullable() })),
});
export type ImageFeedback = z.infer<typeof FeedbackAnswer>;

/** The verdicts on the product's current image check; `null` when it was never image-checked (404). */
export async function fetchImageFeedback(handle: string): Promise<ImageFeedback | null> {
  try {
    return parsed(FeedbackAnswer, await apiGet(`${API.imageFeedback}?handle=${encodeURIComponent(handle)}`), 'badFeedback');
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/** Record (or with `verdict: null` remove) the verdict on one check; the answer is the product's verdicts after the change. */
export async function saveImageFeedback(handle: string, checkKey: string, verdict: CheckVerdict | null, note?: string): Promise<ImageFeedback> {
  const body = await apiSend(API.imageFeedback, { handle, checkKey, verdict, ...(note ? { note } : {}) });
  return parsed(FeedbackAnswer, body, 'badFeedback');
}
