import 'server-only';
import { getTodayPrayerTimes } from '@/features/public-site/server/public-data';
import type { StaffAttendanceMonth } from '@/features/staff/attendance';
import { getDueTimes, hideComingInMonth, hideComingPrayers } from '@/features/staff/prayer-due';
import { getTodayKey } from '@/lib/calculations';

/** The month as visitors may see it at this moment. It is worked out for every request, because the stored month does not know the time. */
export async function hideComing(month: StaffAttendanceMonth) {
  const today = getTodayKey();
  return hideComingInMonth(month, today, getDueTimes(await getTodayPrayerTimes(), today), Date.now());
}

/** The same for the marks of today of everybody. */
export async function hideComingToday<T extends { dateKey: string; prayers: StaffAttendanceMonth['days'][number]['prayers'] }>(members: T[]) {
  const due = getDueTimes(await getTodayPrayerTimes(), getTodayKey());
  return members.map((member) => ({ ...member, prayers: hideComingPrayers(member.prayers, member.dateKey, due, Date.now()) }));
}
