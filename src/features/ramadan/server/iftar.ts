import 'server-only';
import { readHijriCorrection } from '@/features/home-content/read-text';
import { getHomeContent } from '@/features/home-content/server/public-content';
import { formatPrayerTime } from '@/features/prayer-times/prayer-activity';
import { getTodayPrayerTimes } from '@/features/public-site/server/public-data';
import { getHiddenParts } from '@/features/visibility/server/visibility';
import type { Locale } from '@/i18n/config';
import { getHijriDate, getTodayKey, RAMADAN } from '@/lib/calculations';

/** The time of iftar, which is Maghrib. Empty outside Ramadan and while the prayer times are hidden or unknown. */
export async function getIftarToday(locale: Locale): Promise<string> {
  const [content, hidden, prayers] = await Promise.all([getHomeContent(), getHiddenParts(), getTodayPrayerTimes()]);
  const { month } = getHijriDate(getTodayKey(), readHijriCorrection(content?.['islamic-date']));
  if (month !== RAMADAN || !hidden || hidden.includes('home-prayer-times') || !prayers.maghrib) return '';
  return formatPrayerTime(prayers.maghrib, locale);
}
