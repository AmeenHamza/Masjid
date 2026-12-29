import 'server-only';
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { getTodayKey } from '@/lib/calculations';

const TIMEOUT_MS = 3_000;

export type SunTimes = { maghrib: string; /** Null when the answer has none that can be read. */ sunrise: string | null };

const readTime = (value?: string) => /^([01]?\d|2[0-3]):[0-5]\d/.exec(value?.trim() ?? '')?.[0].padStart(5, '0') ?? null;

/** One request per day: the times of a day never change. A failed request is not remembered. */
const readSunTimes = unstable_cache(async (day: string): Promise<SunTimes> => {
  const [year, month, date] = day.split('-');
  const response = await fetch(`https://api.aladhan.com/v1/timingsByCity/${date}-${month}-${year}?city=Karachi&country=Pakistan&method=1`, {
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (!response.ok) throw new Error(`status ${response.status}`);
  const timings = ((await response.json()) as { data?: { timings?: { Maghrib?: string; Sunrise?: string } } }).data?.timings;
  const maghrib = readTime(timings?.Maghrib);
  if (!maghrib) throw new Error('no Maghrib time in the answer');
  return { maghrib, sunrise: readTime(timings?.Sunrise) };
}, ['sun-times'], { revalidate: 86_400 });

/** Karachi's Maghrib and sunrise today (24h HH:mm), or null while they cannot be fetched. Asked once per page. */
export const getSunTimes = cache(async (): Promise<SunTimes | null> => {
  try {
    return await readSunTimes(getTodayKey());
  } catch (error) {
    console.error('[sun times] could not be fetched:', error instanceof Error ? error.message : error);
    return null;
  }
});

export const getMaghribTime = async () => (await getSunTimes())?.maghrib ?? null;
