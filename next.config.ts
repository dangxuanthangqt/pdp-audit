import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

// next-intl without locale routing: the request config reads the locale cookie (docs/i18n.md).
const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

const nextConfig: NextConfig = {
  // Default `.next`. Only the real-data E2E run sets PDP_NEXT_DIST_DIR, so its build never overwrites the `.next` that
  // the app the user is running is serving (tests/e2e-real/).
  distDir: process.env.PDP_NEXT_DIST_DIR?.trim() || '.next',
  // Native addon must stay outside the bundle (loaded by Node at runtime).
  serverExternalPackages: ['better-sqlite3'],
  // Product images come only from the Shopify CDN.
  images: { remotePatterns: [{ protocol: 'https', hostname: 'cdn.shopify.com' }] },
};

export default withNextIntl(nextConfig);
