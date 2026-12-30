import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { getTodayKey } from '@/lib/calculations';

/** The server first answers with the stored page and only then makes the new one, so it is asked again a little later. */
const RETRY_MS = 3_000;
const CHECK_MS = 60_000;

/** Maghrib moves every day. A page that was stored yesterday, or an app left open overnight, fetches the times of today by itself. */
export function useRenewedPage(day: string) {
  const router = useRouter();
  useEffect(() => {
    const isOld = () => getTodayKey() !== day && document.visibilityState === 'visible' && navigator.onLine;
    const renew = () => { if (isOld()) router.refresh(); };
    const first = window.setTimeout(renew, RETRY_MS);
    const timer = window.setInterval(renew, CHECK_MS);
    document.addEventListener('visibilitychange', renew);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', renew);
    };
  }, [day, router]);
}
