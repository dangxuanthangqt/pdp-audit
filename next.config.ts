import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Native addon must stay outside the bundle (loaded by Node at runtime).
  serverExternalPackages: ['better-sqlite3'],
  // Product images come only from the Shopify CDN.
  images: { remotePatterns: [{ protocol: 'https', hostname: 'cdn.shopify.com' }] },
};

export default nextConfig;
