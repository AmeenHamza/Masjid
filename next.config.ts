import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { getAddressRules, MISSING_FILE_RULE } from './src/i18n/address-rules';
import { assertBuildEnvironment } from './src/server/environment';

if (process.env.NODE_ENV === 'production') assertBuildEnvironment();

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

/** Never stored, listed, shown inside another site or named to one. Sent whether or not recovery is on, so they tell nothing. */
const RECOVERY_HEADERS = [
  { key: 'Cache-Control', value: 'no-store' },
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
  { key: 'Referrer-Policy', value: 'no-referrer' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; form-action 'self'" }
];

const nextConfig: NextConfig = {
  // Changes with every deployment, so visitors get the new offline page.
  env: { NEXT_PUBLIC_VERSION: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ?? String(Date.now()) },
  eslint: {
    ignoreDuringBuilds: true
  },
  images: {
    remotePatterns: [{ protocol: 'https', hostname: '**' }],
    formats: ['image/avif', 'image/webp'],
    // Pictures get a new address when they are replaced, so a resized copy can be kept for a month.
    minimumCacheTTL: 2_592_000
  },
  // Pages that were opened are shown again at once; the page itself checks for newer figures.
  // Vercel keeps stored pages itself. Elsewhere browsers would be told that an old copy is fine for a year.
  ...(process.env.VERCEL ? {} : { expireTime: 300 }),
  rewrites: async () => ({ beforeFiles: getAddressRules(), afterFiles: [MISSING_FILE_RULE], fallback: [] }),
  // A changed font gets a new file name.
  headers: async () => [
    { source: '/fonts/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
    { source: '/:language(en|ur)?/admin/recover', headers: RECOVERY_HEADERS }
  ],
  experimental: { staleTimes: { static: 30, dynamic: 0 } }
};

export default withNextIntl(nextConfig);
