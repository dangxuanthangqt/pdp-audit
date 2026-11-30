import Link from 'next/link';
import { connection } from 'next/server';
import { Banner } from '@/components/shell/banner';
import { formatTimestamp } from '@/components/features/shared/format';
import { readLatestRateLimit } from './load-sources';

/** A 429 newer than this still counts as "being blocked now". */
const RECENT_MS = 60 * 60 * 1000;

/** The newest 429 when it is recent, else null. A failed log read is not an error here: no banner is better than a broken page. */
async function recentBlock(now: number): Promise<{ time: string } | null> {
  try {
    const latest = await readLatestRateLimit(); // the end of the log only
    const at = latest ? new Date(latest.time).getTime() : Number.NaN;
    return latest && !Number.isNaN(at) && now - at <= RECENT_MS ? latest : null;
  } catch {
    return null;
  }
}

/**
 * Page-wide notice for the layout banners slot (a function, not a component: it reads the clock and the log per request) while lovepop.com was blocking the tool in the last hour: online scans will fail, so say
 * so on every page and point to the evidence. Renders nothing otherwise.
 */
export async function rateLimitBanner() {
  await connection(); // read per request: a banner baked into a prerendered page would never go away
  const latest = await recentBlock(Date.now());
  if (!latest) return null;
  return (
    <Banner
      variant="warning"
      title="lovepop.com đang chặn công cụ (HTTP 429)"
      action={
        <Link href="/sources#rate-limits" className="inline-flex min-h-11 items-center font-semibold">
          Xem log
        </Link>
      }
    >
      Lần chặn gần nhất lúc <span className="num">{formatTimestamp(latest.time)}</span>. Quét online sẽ thất bại; dùng quét offline hoặc đợi rồi thử lại.
    </Banner>
  );
}
