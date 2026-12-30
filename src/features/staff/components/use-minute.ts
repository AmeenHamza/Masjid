import { useEffect, useState } from 'react';

const CHECK_MS = 15_000;
const toMinute = (time: number) => time - (time % 60_000);

/** The time, renewed every minute, for a page that stays open while a prayer begins. */
export function useMinute() {
  const [now, setNow] = useState(() => toMinute(Date.now()));
  useEffect(() => {
    const timer = window.setInterval(() => setNow(toMinute(Date.now())), CHECK_MS);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}
