'use client';

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import type { PrayerKey } from '@/features/prayer-times/prayer-activity';
import { getPrayerMoment, type PrayerMoment } from '@/features/prayer-times/prayer-moment';
import { rememberPrayers } from '@/features/pwa/prayer-store';

type PrayerState = { /** Null until the browser has told the time. */ moment: PrayerMoment | null; chosen: PrayerKey | null; choose: (prayer: PrayerKey | null) => void };

const PrayerContext = createContext<PrayerState>({ moment: null, chosen: null, choose: () => undefined });
export const usePrayers = () => useContext(PrayerContext);

const useBrowserLayoutEffect = typeof window === 'undefined' ? () => undefined : useLayoutEffect;

type Props = { slots: Partial<Record<PrayerKey, number>>; prayers?: Record<PrayerKey, string>; day: string; children: ReactNode };

/** Keeps the time, and which prayer the visitor is looking at. The pictures and texts follow two attributes of the page. */
export function PrayerProvider({ slots, prayers, day, children }: Props) {
  const [moment, setMoment] = useState<PrayerMoment | null>(null);
  const [chosen, setChosen] = useState<PrayerKey | null>(null);

  useEffect(() => {
    if (prayers) rememberPrayers({ prayers, day });
  }, [prayers, day]);

  useBrowserLayoutEffect(() => {
    const update = () => {
      if (document.visibilityState === 'visible') setMoment(getPrayerMoment(slots, Date.now()));
    };
    update();
    const timer = window.setInterval(update, 1000);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [slots]);

  const scene = chosen ?? moment?.current;
  const shown = chosen ?? moment?.next;
  useBrowserLayoutEffect(() => {
    if (!scene || !shown) return;
    document.documentElement.dataset.scene = scene;
    document.documentElement.dataset.shown = shown;
  }, [scene, shown]);

  const choose = useCallback((prayer: PrayerKey | null) => setChosen((current) => (current === prayer ? null : prayer)), []);
  const state = useMemo(() => ({ moment, chosen, choose }), [moment, chosen, choose]);
  return <PrayerContext.Provider value={state}>{children}</PrayerContext.Provider>;
}
