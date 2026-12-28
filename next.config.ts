import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { assertBuildEnvironment } from './src/server/environment';

if (process.env.NODE_ENV === 'production') assertBuildEnvironment();

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const nextConfig: NextConfig = {
  eslint: {
    ignoreDuringBuilds: true
  },
  images: {
    remotePatterns: [{ protocol: 'https', hostname: '**' }]
  }
};

export default withNextIntl(nextConfig);
