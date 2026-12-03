import { cookies } from 'next/headers';
import Link from 'next/link';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { formatTimestamp } from '@/components/features/shared/format';
import { DismissibleBanner } from './dismissible-banner';
import { readLatestRateLimit } from './load-sources';
import { RATE_LIMIT_DISMISSED_COOKIE } from './rate-limit-dismissal';

/** A 429 newer than this still counts as "being blocked now". */
const RECENT_MS = 60 * 60 * 1000;

/** The user closed the banner for this block (or a later one). No readable cookie (outside a request) means not closed. */
async function dismissedFor(blockedAt: number): Promise<boolean> {
  try {
    const value = Number((await cookies()).get(RATE_LIMIT_DISMISSED_COOKIE)?.value);
    return Number.isFinite(value) && value >= blockedAt;
  } catch {
    return false;
  }
}

/** The newest 429 when it is recent, else null. A failed log read is not an error here: no banner is better than a broken page. */
async function recentBlock(now: number): Promise<{ time: string; at: number } | null> {
  try {
    const latest = await readLatestRateLimit(); // the end of the log only
    const at = latest ? new Date(latest.time).getTime() : Number.NaN;
    return latest && !Number.isNaN(at) && now - at <= RECENT_MS ? { time: latest.time, at } : null;
  } catch {
    return null;
  }
}

/**
 * Page-wide notice for the layout banners slot (a function, not a component: it reads the clock and the log per request) while lovepop.com was blocking the tool in the last hour: online scans will fail, so say
 * so on every page and point to the evidence. Renders nothing otherwise, or once the user closed it for this block.
 */
export async function rateLimitBanner() {
  await connection(); // read per request: a banner baked into a prerendered page would never go away
  const latest = await recentBlock(Date.now());
  if (!latest || (await dismissedFor(latest.at))) return null;
  const t = await getTranslations('sources.rateLimitBanner');
  return (
    <DismissibleBanner
      blockedAt={latest.at}
      variant="warning"
      title={t('title')}
      action={
        <Link href="/sources#rate-limits" className="inline-flex min-h-11 items-center font-semibold">
          {t('viewLog')}
        </Link>
      }
    >
      {t.rich('body', { at: formatTimestamp(latest.time), num: (chunks) => <span className="num">{chunks}</span> })}
    </DismissibleBanner>
  );
}
