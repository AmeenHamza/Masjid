import type { PrayerKey } from '@/features/prayer-times/prayer-activity';

const KEY = 'last-prayer-times';

export type StoredPrayers = { prayers: Record<PrayerKey, string>; day: string };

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
