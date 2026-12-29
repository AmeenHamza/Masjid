import { getRecordDate, type AdminRecord } from '@/features/admin/record';
import { ATTENDANCE_FIELDS, PRAYER_ORDER, type PrayerKey } from '@/features/staff/attendance';
import { isComing, type DueTimes, type ShownStatus } from '@/features/staff/prayer-due';
import type { UnmarkedRule } from '@/features/site-options/options';

/** The server also takes "Imam Ali" and "imam ali" for the same person. */
export const getStaffKey = (record: AdminRecord) => `${String(record.staffName ?? '').trim().toLowerCase()}|${String(record.role ?? '').trim()}`;

/** Every day of one staff member, newest first. */
export function getDaysOf(records: AdminRecord[], member: AdminRecord): AdminRecord[] {
  return records.filter((record) => getStaffKey(record) === getStaffKey(member)).sort((a, b) => getRecordDate(b).localeCompare(getRecordDate(a)));
}

/** One entry for each staff member: the newest day. */
export function listStaff(records: AdminRecord[]): AdminRecord[] {
  const newest = new Map<string, AdminRecord>();
  for (const record of records) {
    if (!String(record.staffName ?? '').trim()) continue;
    const known = newest.get(getStaffKey(record));
    if (!known || getRecordDate(record) > getRecordDate(known)) newest.set(getStaffKey(record), record);
  }
  return [...newest.values()].sort((a, b) => String(a.staffName).localeCompare(String(b.staffName)));
}

export function getPrayers(record: AdminRecord): Partial<Record<PrayerKey, ShownStatus>> {
  return Object.fromEntries(PRAYER_ORDER.map((prayer) => [prayer, record[ATTENDANCE_FIELDS[prayer]] ?? undefined]));
}

/** A saved day as visitors see it: prayers to come are "Later", and what nobody marked follows the rule of the site. */
export function showDay(record: AdminRecord, unmarked: UnmarkedRule, due: DueTimes, now: number): AdminRecord {
  const date = getRecordDate(record);
  const marks = PRAYER_ORDER.map((prayer) => [ATTENDANCE_FIELDS[prayer], isComing(prayer, date, due, now) ? 'Later' : record[ATTENDANCE_FIELDS[prayer]] ?? unmarked]);
  return { ...record, ...Object.fromEntries(marks) };
}
