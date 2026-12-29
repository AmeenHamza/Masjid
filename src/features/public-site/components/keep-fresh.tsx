'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

const MAX_AGE_MS = 60_000;
/** An old copy is renewed in the background when it is served, which takes a moment. */
const RENEWAL_MS = 3_000;
/** A page that could not read its records asks again soon. */
const INCOMPLETE_AGE_MS = 6_000;

/**
 * A page nobody opened for a while is first served as it was stored, so it
 * asks again once. After that it checks every minute while somebody looks at it.
 */
export function KeepFresh({ renderedAt, isIncomplete = false }: { renderedAt: number; isIncomplete?: boolean }) {
  const router = useRouter();

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) router.refresh();
    };
    const isOld = Date.now() - renderedAt > MAX_AGE_MS;
    const pause = isIncomplete ? INCOMPLETE_AGE_MS : MAX_AGE_MS;
    const timer = window.setTimeout(refresh, isOld ? RENEWAL_MS : pause);
    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > MAX_AGE_MS) refresh();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const interval = window.setInterval(refresh, pause);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [renderedAt, isIncomplete, router]);

  return null;
}
