import { getPrayerSlots, KARACHI_OFFSET_MS } from '@/features/prayer-times/prayer-moment';
import type { PrayerKey as AnyPrayer } from '@/features/prayer-times/prayer-activity';
import { getSun } from '@/features/prayer-times/sun';
import { PRAYER_ORDER, type MarkedStatus, type PrayerKey, type StaffAttendanceMonth } from '@/features/staff/attendance';

/** When each prayer of a day begins, in minutes since midnight. */
export type DueTimes = Record<PrayerKey, number>;
export type ShownStatus = MarkedStatus | 'Later';

const FRIDAY = 5;

/** A time that is missing or cannot be read is estimated from the sun, so no prayer is marked long before it can be prayed. */
export function getDueTimes(prayers: Record<AnyPrayer, string>, dateKey: string): DueTimes {
  const known = getPrayerSlots(prayers);
  const { sunrise, sunset } = getSun(dateKey);
  const isFriday = new Date(`${dateKey}T00:00:00Z`).getUTCDay() === FRIDAY;
  return {
    fajr: known.fajr ?? sunrise - 60,
    zohar: (isFriday ? known.juma : undefined) ?? known.zohar ?? 780,
    asr: known.asr ?? sunset - 90,
    maghrib: known.maghrib ?? sunset,
    isha: known.isha ?? sunset + 90
  };
}

/** Whether a prayer still lies ahead. Any day before today is over, any day after it has not begun. */
export function isComing(prayer: PrayerKey, dateKey: string, due: DueTimes, now: number): boolean {
  const clock = new Date(now + KARACHI_OFFSET_MS);
  const today = clock.toISOString().slice(0, 10);
  return dateKey === today ? clock.getUTCHours() * 60 + clock.getUTCMinutes() < due[prayer] : dateKey > today;
}

/** What visitors may see of one day: a prayer whose time has not come is neither attended nor missed, whatever is saved. */
export function hideComingPrayers(prayers: Record<PrayerKey, MarkedStatus>, dateKey: string, due: DueTimes, now: number): Record<PrayerKey, ShownStatus> {
  const today = new Date(now + KARACHI_OFFSET_MS).toISOString().slice(0, 10);
  // A page stored yesterday shows yesterday's marks until it is renewed; none of them are about today.
  return Object.fromEntries(PRAYER_ORDER.map((prayer) => [prayer, dateKey === today && !isComing(prayer, dateKey, due, now) ? prayers[prayer] : 'Later'])) as Record<PrayerKey, ShownStatus>;
}

export type ShownDay = Omit<StaffAttendanceMonth['days'][number], 'prayers'> & { prayers: Record<PrayerKey, ShownStatus> };
/** `coming` holds the prayers of today that are not counted yet. */
export type ShownMonth = Omit<StaffAttendanceMonth, 'days'> & { days: ShownDay[]; coming: PrayerKey[] };

/** The same for the month view: the coming prayers of today are left out of its totals as well. */
export function hideComingInMonth(month: StaffAttendanceMonth, today: string, due: DueTimes, now: number): ShownMonth {
  const saved = month.days.find((day) => day.dateKey === today);
  if (!saved) return { ...month, coming: [] };
  const prayers = hideComingPrayers(saved.prayers, today, due, now);
  const coming = PRAYER_ORDER.filter((prayer) => prayers[prayer] === 'Later');
  const summary = { ...month.summary };
  for (const prayer of coming) if (saved.prayers[prayer] === 'Present') summary[prayer] -= 1;
  return { ...month, summary, coming, days: month.days.map((day) => (day === saved ? { ...day, prayers } : day)) };
}

/** How often a prayer of the month has a mark. Counted from the days themselves, so what nobody marked is never taken for absent. */
export const countStatus = ({ days }: ShownMonth, prayer: PrayerKey, status: ShownStatus) => days.filter((day) => day.prayers[prayer] === status).length;
