import 'server-only';
import { getTodayPrayerTimes } from '@/features/public-site/server/public-data';
import { ATTENDANCE_FIELDS, PRAYER_ORDER, type StaffAttendanceMonth } from '@/features/staff/attendance';
import { getDueTimes, hideComingInMonth, hideComingPrayers, isComing } from '@/features/staff/prayer-due';
import { getTodayKey, toDateKey } from '@/lib/calculations';

/** The month as visitors may see it at this moment. It is worked out for every request, because the stored month does not know the time. */
export async function hideComing(month: StaffAttendanceMonth) {
  const today = getTodayKey();
  return hideComingInMonth(month, today, getDueTimes(await getTodayPrayerTimes(), today), Date.now());
}

/** The same for the marks of today of everybody. */
export async function hideComingToday<T extends { dateKey: string; prayers: StaffAttendanceMonth['days'][number]['prayers'] }>(members: T[]) {
  const due = await getDueToday();
  return members.map((member) => ({ ...member, prayers: hideComingPrayers(member.prayers, member.dateKey, due, Date.now()) }));
}

export const getDueToday = async () => getDueTimes(await getTodayPrayerTimes(), getTodayKey());

/** What may be saved of a day: nobody can have attended or missed a prayer that has not begun, whatever was sent. */
export async function clearComingMarks(marks: Record<string, unknown>, dateKey: unknown) {
  const day = toDateKey(dateKey) ?? getTodayKey();
  if (day < getTodayKey()) return marks;
  const due = await getDueToday();
  const coming = PRAYER_ORDER.filter((prayer) => isComing(prayer, day, due, Date.now())).map((prayer) => ATTENDANCE_FIELDS[prayer]);
  return { ...marks, ...Object.fromEntries(coming.map((field) => [field, null])) };
}
