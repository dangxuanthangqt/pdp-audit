'use client';

import { useState } from 'react';
import { Banner, type BannerProps } from '@/components/shell/banner';
import { RATE_LIMIT_DISMISSED_COOKIE, RATE_LIMIT_DISMISSED_MAX_AGE_S } from './rate-limit-dismissal';

interface DismissibleBannerProps extends Omit<BannerProps, 'onDismiss'> {
  /** Time of the block this banner is about (ms). Closing remembers it, so only a newer block brings the banner back. */
  blockedAt: number;
}

/** A Banner with a ✕. Hides at once, and sets a cookie so the server does not draw it again for the same block. */
export function DismissibleBanner({ blockedAt, ...banner }: DismissibleBannerProps) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  return (
    <Banner
      {...banner}
      onDismiss={() => {
        document.cookie = `${RATE_LIMIT_DISMISSED_COOKIE}=${blockedAt}; path=/; max-age=${RATE_LIMIT_DISMISSED_MAX_AGE_S}; samesite=lax`;
        setHidden(true);
      }}
    />
  );
}
