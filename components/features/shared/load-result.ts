// What a page loader returns. Pages never throw for data problems: they render the state (and 404 for `not_found`).
// Loaders live in components/features/<page>/load-*.ts and are the only place a page reaches for data, so wiring a
// page to a read model (lib/views/*) changes one file.

import { clientErrorText } from '@/lib/ui/client-error';

export type Loaded<T> =
  | { state: 'ok'; data: T }
  | { state: 'not_found' }
  | { state: 'error'; message: string };

export type Problem = Exclude<Loaded<unknown>, { state: 'ok' }>;

export const ok = <T>(data: T): Loaded<T> => ({ state: 'ok', data });
export const notFound = (): Loaded<never> => ({ state: 'not_found' });
/** The default-locale text of a thrown non-Error; LoadProblem shows `errors.client.unknown` in the UI language for it. */
export const UNKNOWN_LOAD_ERROR = clientErrorText('unknown');

export const failed = (error: unknown): Loaded<never> => ({
  state: 'error',
  message: error instanceof Error ? error.message : UNKNOWN_LOAD_ERROR,
});

/** Run a loader body and turn a thrown error into the `error` state (a missing DB table must not white-screen a page). */
export async function guarded<T>(run: () => Promise<Loaded<T>> | Loaded<T>): Promise<Loaded<T>> {
  try {
    return await run();
  } catch (error) {
    return failed(error);
  }
}
