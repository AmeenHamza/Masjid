import 'server-only';
import { unstable_cache } from 'next/cache';
import { getTodayKey } from '@/lib/calculations';

const TIMEOUT_MS = 3_000;

/** One request per day: the time of a day never changes. A failed request is not remembered. */
const readMaghrib = unstable_cache(async (day: string): Promise<string> => {
  const [year, month, date] = day.split('-');
  const response = await fetch(`https://api.aladhan.com/v1/timingsByCity/${date}-${month}-${year}?city=Karachi&country=Pakistan&method=1`, {
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (!response.ok) throw new Error(`status ${response.status}`);
  const payload = (await response.json()) as { data?: { timings?: { Maghrib?: string } } };
  const time = /^([01]?\d|2[0-3]):[0-5]\d/.exec(payload.data?.timings?.Maghrib?.trim() ?? '')?.[0];
  if (!time) throw new Error('no Maghrib time in the answer');
  return time.padStart(5, '0');
}, ['maghrib'], { revalidate: 86_400 });

/** Karachi's Maghrib today (24h HH:mm), or null while it cannot be fetched. */
export async function getMaghribTime(): Promise<string | null> {
  try {
    return await readMaghrib(getTodayKey());
  } catch (error) {
    console.error('[maghrib] could not be fetched:', error instanceof Error ? error.message : error);
    return null;
  }
}
