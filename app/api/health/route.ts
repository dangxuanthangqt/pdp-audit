// GET /api/health: database reachable, WAL on, queued / running job counts. Localhost only, like every API route.
import { NextResponse } from 'next/server';
import { getSqlite } from '@/lib/db/client';
import { rejectCrossSite } from '@/lib/jobs/request-guards';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET(request: Request) {
  const refused = rejectCrossSite(request);
  if (refused) return refused;
  try {
    const sqlite = getSqlite();
    const journalMode = String(sqlite.pragma('journal_mode', { simple: true }));
    const queued = (sqlite.prepare("select count(*) as n from jobs where status = 'queued'").get() as { n: number }).n;
    const running = (sqlite.prepare("select count(*) as n from jobs where status = 'running'").get() as { n: number }).n;
    return NextResponse.json({ ok: true, db: { journalMode }, jobs: { queued, running } });
  } catch (err) {
    console.error('[health] database check failed:', err);
    return NextResponse.json({ ok: false, error: 'database unavailable' }, { status: 503 });
  }
}
