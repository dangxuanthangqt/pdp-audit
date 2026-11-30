import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Native addon must stay outside the bundle (loaded by Node at runtime).
  serverExternalPackages: ['better-sqlite3'],
};

export default nextConfig;
