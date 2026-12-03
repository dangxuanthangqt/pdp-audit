// Browser side of POST /api/jobs/:id/cancel. Its own file because api-client.ts is at the 200-line limit.
// The answer is a reason the UI words itself (`common.job.cancel.*`), never the server's English text.

/** Why a cancel did not happen: `ended` = already finished or cannot be cancelled while running (404 / 409), `failed` = anything else. */
export type CancelOutcome = { ok: true } | { ok: false; reason: 'ended' | 'failed' };

/** Ask the server to cancel job `id`. Never throws: a network error or an unexpected status is `{ ok: false, reason: 'failed' }`. */
export async function cancelJob(id: number): Promise<CancelOutcome> {
  try {
    const res = await fetch(`/api/jobs/${encodeURIComponent(String(id))}/cancel`, { method: 'POST', cache: 'no-store' });
    if (res.ok) return { ok: true };
    return { ok: false, reason: res.status === 404 || res.status === 409 ? 'ended' : 'failed' };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}
