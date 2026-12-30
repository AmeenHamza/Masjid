import { minutesToCanonical24, parsePrayerTimeToMinutes } from '@/features/prayer-times/prayer-activity';
import { getSun, type Place } from '@/features/prayer-times/sun';

/** What a browser needs to work out Maghrib of any day by itself. */
export type SunRule = Place & { /** Added to sunset; may be below zero. */ minutes: number };

export const MAX_MAGHRIB_MINUTES = 30;
/** Pakistan. Outside it the numbers are mistyped, most often in the wrong order. */
export const PLACE_LIMITS = { latitude: [23, 38], longitude: [60, 78] } as const;
/** A time set by hand that is further from sunset than this is a typing mistake, such as 6 AM for 6 PM. */
const MAX_FROM_SUNSET = 60;

/** The only place where Maghrib is worked out: pages, reminders, attendance and the offline page all use it. */
export const getMaghrib = (day: string, rule: SunRule) => minutesToCanonical24(getSun(day, rule).sunset + rule.minutes);

export function isNearSunset(time: string, day: string, place: Place) {
  const minutes = parsePrayerTimeToMinutes(time);
  return minutes !== null && Math.abs(minutes - getSun(day, place).sunset) <= MAX_FROM_SUNSET;
}
