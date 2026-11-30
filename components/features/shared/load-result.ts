// What a page loader returns. Pages never throw for data problems: they render the state (and 404 for `not_found`).
// Loaders live in components/features/<page>/load-*.ts and are the only place a page reaches for data, so wiring a
// page to a read model (lib/views/*) changes one file.

export type Loaded<T> =
  | { state: 'ok'; data: T }
  | { state: 'unavailable'; reason: string }
  | { state: 'not_found' }
  | { state: 'error'; message: string };

export type Problem = Exclude<Loaded<unknown>, { state: 'ok' }>;

export const ok = <T>(data: T): Loaded<T> => ({ state: 'ok', data });
export const notFound = (): Loaded<never> => ({ state: 'not_found' });
export const failed = (error: unknown): Loaded<never> => ({
  state: 'error',
  message: error instanceof Error ? error.message : 'Lỗi không xác định',
});

/** The page's read model is not connected yet: say so plainly instead of showing invented or empty numbers. */
export const READ_MODEL_PENDING = 'Bộ đọc dữ liệu của trang này chưa được nối, nên chưa có số liệu để hiển thị.';
export const unavailable = (reason: string = READ_MODEL_PENDING): Loaded<never> => ({ state: 'unavailable', reason });

/** Run a loader body and turn a thrown error into the `error` state (a missing DB table must not white-screen a page). */
export async function guarded<T>(run: () => Promise<Loaded<T>> | Loaded<T>): Promise<Loaded<T>> {
  try {
    return await run();
  } catch (error) {
    return failed(error);
  }
}
