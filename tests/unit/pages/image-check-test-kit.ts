// Shared fixtures and helpers of the /image-check page tests (TEST DATA ONLY).
import { screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { vi } from 'vitest';
import ImageCheckPage from '@/app/(pages)/image-check/page';
import { loadImageCheck } from '@/components/features/image-check/load-image-check';
import type { AccuracyRow } from '@/lib/image-check/feedback';
import { ok } from '@/components/features/shared/load-result';
import { mockFetch } from './fetch-mock';
import { renderPageUi } from './render-helpers';

export const COLLECTIONS = [
  { handle: 'pop-up-christmas-cards', title: 'Pop-up Christmas Cards', products: 40 },
  { handle: 'holiday-card-packs', title: 'Holiday Card Packs', products: 12 },
];
export const ACCURACY: AccuracyRow[] = [
  { prompt_version: 'v1-1a2b3c4d', judged: 10, correct: 8, incorrect: 2, accuracy: 0.8, by_check: { subject_match: { correct: 5, incorrect: 2 }, wrong_images: { correct: 3, incorrect: 0 } } },
  { prompt_version: null, judged: 2, correct: 1, incorrect: 1, accuracy: 0.5, by_check: {} },
];
export const STATUS = {
  collection: 'pop-up-christmas-cards', bubbles: true, products: 40, checked: 30, pending: 10, pending_sentiment: 4, pending_other: 6,
  collections: [
    { handle: 'pop-up-christmas-cards', label: null, scanned: true, products: 30, pending: 6 },
    { handle: 'santa-cards', label: 'Santa', scanned: true, products: 10, pending: 4 },
    { handle: 'elf-cards', label: 'Elves', scanned: false, products: 0, pending: 0 },
  ],
};
export const BATCH = {
  batch: 'pop-up-christmas-cards', dir: '/app/ai-queue/pop-up-christmas-cards',
  manifest: { created_at: '2026-12-01T09:30:00', prompt_version: 'v1-1a2b3c4d', products: 18, images: 54, unique_images: 50, width: 600 },
  parts: ['manifest-part-1.json', 'manifest-part-2.json'],
  results: [] as { file: string; bytes: number; modified_at: string }[],
};
export const job = (id: number, over: Record<string, unknown>) => ({ id, status: 'done', progress_current: 1, progress_total: 1, progress_message: null, error: null, ...over });

export const state: { batch: typeof BATCH | null } = { batch: null };
export type Routes = NonNullable<Parameters<typeof mockFetch>[0]>;
export function api(extra: Routes = {}) {
  return mockFetch({ 'GET /api/image-check/status': () => ({ body: { status: STATUS, batch: state.batch, prompt_version: 'v1-1a2b3c4d' } }), ...extra });
}
export async function mount() {
  const view = renderPageUi(h('div', null, await ImageCheckPage({ searchParams: Promise.resolve({}) })));
  await screen.findByRole('table', { name: 'Tiến độ kiểm tra ảnh của collection và các bubble' });
  return view;
}

export function resetImageCheckState() {
  state.batch = null;
  vi.mocked(loadImageCheck).mockResolvedValue(ok({ collections: COLLECTIONS, initial: 'pop-up-christmas-cards', accuracy: ACCURACY }));
}
