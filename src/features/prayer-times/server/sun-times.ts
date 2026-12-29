import 'server-only';
import { minutesToCanonical24 } from '@/features/prayer-times/prayer-activity';
import type { SunRule } from '@/features/prayer-times/maghrib';
import { getSun, MASJID_PLACE } from '@/features/prayer-times/sun';
import { getSiteOptions } from '@/features/site-options/server/site-options';
import type { MaghribRule } from '@/features/site-options/options';
import { getTodayKey } from '@/lib/calculations';

export const toSunRule = ({ mode, latitude, longitude, minutes }: MaghribRule): SunRule | undefined => (mode === 'automatic' ? { latitude, longitude, minutes } : undefined);

/** The place of the masjid, and the sun over it today. `sunrise` is null and `rule` absent when it cannot be read where the masjid is. */
export async function getSunToday() {
  const maghrib = (await getSiteOptions())?.maghrib;
  const sun = getSun(getTodayKey(), maghrib);
  const place = maghrib ? { latitude: maghrib.latitude, longitude: maghrib.longitude } : MASJID_PLACE;
  return { ...sun, place, sunriseTime: maghrib ? minutesToCanonical24(sun.sunrise) : null, rule: maghrib && toSunRule(maghrib) };
}
