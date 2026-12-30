'use client';

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { getSky, PRAYER_SKIES, showSky, type Sky, type SkyPlan } from '@/features/courtyard/sky';
import type { SunRule } from '@/features/prayer-times/maghrib';
import type { PrayerKey } from '@/features/prayer-times/prayer-activity';
import { getPrayerMoment, type PrayerMoment } from '@/features/prayer-times/prayer-moment';
import { rememberPrayers } from '@/features/pwa/prayer-store';
import { useRenewedPage } from '@/features/courtyard/components/use-renewed-page';

type PrayerState = { /** Null until the browser has told the time. */ moment: PrayerMoment | null; chosen: PrayerKey | null; choose: (prayer: PrayerKey | null) => void };

const PrayerContext = createContext<PrayerState>({ moment: null, chosen: null, choose: () => undefined });
export const usePrayers = () => useContext(PrayerContext);

const useBrowserLayoutEffect = typeof window === 'undefined' ? () => undefined : useLayoutEffect;

type Props = { slots: Partial<Record<PrayerKey, number>>; sky: SkyPlan; prayers?: Record<PrayerKey, string>; day: string; /** Absent while Maghrib is set by hand. */ sun?: SunRule; children: ReactNode };

/** Keeps the time, and which prayer the visitor is looking at. The pictures and texts follow two attributes of the page. */
export function PrayerProvider({ slots, sky, prayers, day, sun, children }: Props) {
  const [moment, setMoment] = useState<PrayerMoment | null>(null);
  const [present, setPresent] = useState<Sky | null>(null);
  const [chosen, setChosen] = useState<PrayerKey | null>(null);

  useEffect(() => {
    if (prayers) rememberPrayers({ prayers, day, sun });
  }, [prayers, day, sun]);
  useRenewedPage(day);

  useBrowserLayoutEffect(() => {
    const update = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      setMoment(getPrayerMoment(slots, now));
      const light = getSky(sky, now);
      setPresent((last) => (last?.scene === light.scene && last.height === light.height ? last : light));
    };
    update();
    const timer = window.setInterval(update, 1000);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [slots, sky]);

  const shown = chosen ?? moment?.next;
  useBrowserLayoutEffect(() => {
    if (shown) document.documentElement.dataset.shown = shown;
  }, [shown]);

  const light = chosen ? PRAYER_SKIES[chosen] : present;
  useBrowserLayoutEffect(() => {
    if (light) showSky(light);
  }, [light]);

  const choose = useCallback((prayer: PrayerKey | null) => setChosen((current) => (current === prayer ? null : prayer)), []);
  const state = useMemo(() => ({ moment, chosen, choose }), [moment, chosen, choose]);
  return <PrayerContext.Provider value={state}>{children}</PrayerContext.Provider>;
}
