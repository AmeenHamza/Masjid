'use client';

import { useEffect } from 'react';
import type { Locale } from '@/i18n/config';

/** Starts the file that shows the offline page and receives notifications, after everything else has loaded. */
export function AppSetup({ locale }: { locale: Locale }) {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const start = () => {
      const address = `/sw.js?version=${process.env.NEXT_PUBLIC_VERSION}&language=${locale}`;
      navigator.serviceWorker.register(address).catch(() => undefined);
    };
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
    return () => window.removeEventListener('load', start);
  }, [locale]);

  return null;
}
