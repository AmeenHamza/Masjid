import { getMaghrib, type SunRule } from '@/features/prayer-times/maghrib';
import type { PrayerKey } from '@/features/prayer-times/prayer-activity';

const KEY = 'last-prayer-times';

export type StoredPrayers = { prayers: Record<PrayerKey, string>; day: string; /** Lets this device work out Maghrib of later days by itself. */ sun?: SunRule };

/** The stored times as they apply on a day: Maghrib follows the sun, the others stay as they were last seen. */
export function getPrayersOn(day: string, { prayers, sun }: StoredPrayers): Record<PrayerKey, string> {
  return prayers.maghrib && sun ? { ...prayers, maghrib: getMaghrib(day, sun) } : prayers;
}

/** Remembers the times that were just shown, with their day, for when there is no connection. */
export function rememberPrayers(stored: StoredPrayers) {
  if (!Object.values(stored.prayers).some(Boolean)) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(stored));
  } catch {
    // Private windows may refuse to store anything.
  }
}

export function readPrayers(): StoredPrayers | null {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? 'null') as StoredPrayers | null;
    return stored?.day && stored.prayers ? stored : null;
  } catch {
    return null;
  }
}
