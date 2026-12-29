import 'server-only';

import { StaffRecord } from '@/features/staff/models/StaffRecord';
import type { UnmarkedRule } from '@/features/site-options/options';
import { readSiteOptions } from '@/features/site-options/server/site-options';
import { ATTENDANCE_FIELDS, PRAYER_ORDER, STAFF_ROLES, type AttendanceStatus, type MarkedStatus, type PrayerKey, type RoleTodayStatus, type StaffAttendanceDay, type StaffAttendanceMonth, type StaffRole } from '@/features/staff/attendance';
import { getTodayKey, toDateKey } from '@/lib/calculations';

function serialize<T>(data: T): T {
  return JSON.parse(JSON.stringify(data)) as T;
}

/**
 * Works out the status of one prayer on one day.
 * - An explicit "Present"/"Absent" saved by the admin is always returned as-is.
 * - If nobody marked it, the setting of the super admin decides: Present, as
 *   it always was, or "not marked". Nobody is ever shown as absent without an
 *   admin saying so. This does not apply when no one is assigned to the role at all
 *   (hasAssignedStaff: false), since there is no one to default to Present.
 */
export function computePrayerStatus(options: {
  storedValue: AttendanceStatus | string | undefined | null;
  hasAssignedStaff?: boolean;
  /** What a super admin chose for prayers nobody marked. */
  unmarked: UnmarkedRule;
}): MarkedStatus {
  const { storedValue, hasAssignedStaff = true, unmarked } = options;

  if (storedValue === 'Present') return 'Present';
  if (storedValue === 'Absent') return 'Absent';
  return hasAssignedStaff ? unmarked : 'Absent';
}

type StaffRecordLean = {
  _id: string;
  staffName: string;
  role: string;
  dateKey: string | Date;
  fajrAttendance?: AttendanceStatus;
  zoharAttendance?: AttendanceStatus;
  asrAttendance?: AttendanceStatus;
  maghribAttendance?: AttendanceStatus;
  ishaAttendance?: AttendanceStatus;
  note?: string;
};

const staffDateKey = (value: string | Date) => toDateKey(value) ?? String(value).slice(0, 10);

/**
 * Finds who is currently serving each role (whoever has the most recent
 * attendance activity for that role) and computes today's live status
 * for each of the five prayers. Throws if the records cannot be read, so
 * nobody is ever shown as absent because of a database problem.
 */
export async function getStaffAttendanceOverview(): Promise<RoleTodayStatus[]> {
  const { unmarked } = await readSiteOptions();

  const todayKey = getTodayKey();

  const allRecords = await StaffRecord.find().sort({ dateKey: -1, createdAt: -1 }).lean<StaffRecordLean[]>();

  return STAFF_ROLES.map((role) => {
    const roleRecords = allRecords.filter((record) => record.role === role);
    const activeStaffName = roleRecords[0]?.staffName ?? null;

    const todaysRecord = activeStaffName
      ? roleRecords.find((record) => record.staffName.toLowerCase() === activeStaffName.toLowerCase() && staffDateKey(record.dateKey) === todayKey)
      : undefined;

    const prayers = PRAYER_ORDER.reduce((acc, prayer) => {
      acc[prayer] = computePrayerStatus({
        storedValue: todaysRecord?.[ATTENDANCE_FIELDS[prayer]],
        hasAssignedStaff: Boolean(activeStaffName),
        unmarked
      });
      return acc;
    }, {} as Record<PrayerKey, MarkedStatus>);

    return { role, staffName: activeStaffName, dateKey: todayKey, prayers };
  });
}

/**
 * Builds the full month view for one role: one row per day (up to today
 * for the current month, the whole month otherwise) with live-computed
 * status for every prayer, plus a Present-count summary per prayer.
 */
export async function getStaffAttendanceMonth(role: StaffRole, month: number, year: number): Promise<StaffAttendanceMonth> {
  const empty: StaffAttendanceMonth = {
    role,
    staffName: null,
    month,
    year,
    days: [],
    summary: { daysCounted: 0, fajr: 0, zohar: 0, asr: 0, maghrib: 0, isha: 0 }
  };

  const { unmarked } = await readSiteOptions();

  const todayKey = getTodayKey();

  const roleRecords = await StaffRecord.find({ role }).sort({ dateKey: -1, createdAt: -1 }).lean<StaffRecordLean[]>();

  if (roleRecords.length === 0) return empty;

  const activeStaffName = roleRecords[0].staffName;
  const staffRecords = roleRecords.filter((record) => record.staffName.toLowerCase() === activeStaffName.toLowerCase());
  const recordsByDate = new Map<string, StaffRecordLean>();
  staffRecords.forEach((record) => {
    recordsByDate.set(staffDateKey(record.dateKey), record);
  });

  // The earliest saved date is the day this staff member was actually added.
  // Never show a row for days before that — there is nothing to show and
  // nothing gets auto-filled in.
  const staffDateKeys = staffRecords.map((record) => staffDateKey(record.dateKey)).sort();
  const earliestDateKey = staffDateKeys[0];

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const monthKeyPrefix = `${year}-${String(month).padStart(2, '0')}`;
  const isCurrentMonth = todayKey.startsWith(monthKeyPrefix);
  const lastDay = isCurrentMonth ? Number(todayKey.slice(8, 10)) : daysInMonth;
  const isFutureMonth = `${monthKeyPrefix}-01` > todayKey;

  if (isFutureMonth) return empty;

  const days: StaffAttendanceDay[] = [];
  const summary = { daysCounted: 0, fajr: 0, zohar: 0, asr: 0, maghrib: 0, isha: 0 };

  for (let day = 1; day <= lastDay; day += 1) {
    const dateKey = `${monthKeyPrefix}-${String(day).padStart(2, '0')}`;

    // Skip any day before the staff member's actual hire date — there is
    // nothing to show for it.
    if (earliestDateKey && dateKey < earliestDateKey) continue;

    const record = recordsByDate.get(dateKey);

    const prayers = PRAYER_ORDER.reduce((acc, prayer) => {
      const status = computePrayerStatus({
        storedValue: record?.[ATTENDANCE_FIELDS[prayer]],
        unmarked
      });
      acc[prayer] = status;
      if (status === 'Present') summary[prayer] += 1;
      return acc;
    }, {} as Record<PrayerKey, MarkedStatus>);

    days.push({
      dateKey,
      recordId: record?._id ? String(record._id) : null,
      prayers,
      note: record?.note ?? ''
    });
    summary.daysCounted += 1;
  }

  days.reverse();

  return serialize({
    role,
    staffName: activeStaffName,
    month,
    year,
    days,
    summary
  });
}
