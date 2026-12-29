import 'server-only';
import { unstable_cache } from 'next/cache';
import { loadOrNull } from '@/features/public-site/server/load-or-null';
import { publicCache } from '@/features/public-site/server/public-cache';
import type { StaffRole } from '@/features/staff/attendance';
import { getStaffAttendanceMonth, getStaffAttendanceOverview } from '@/features/staff/server/staff-attendance';
import { getTodayKey } from '@/lib/calculations';

const options = publicCache('public-staff-records');

// The day is part of the key, so nothing of yesterday is ever shown as today.
const readToday = unstable_cache((_today: string) => getStaffAttendanceOverview(), ['public-staff-today'], options);
const readMonth = unstable_cache((_today: string, role: StaffRole, month: number, year: number) => getStaffAttendanceMonth(role, month, year), ['public-staff-month'], options);

/** Null when it cannot be read: nobody may look absent because of a database problem. */
export const getPublicStaffAttendance = () => loadOrNull('Staff attendance', () => readToday(getTodayKey()));
export const getPublicStaffMonth = (role: StaffRole, month: number, year: number) => loadOrNull('Staff attendance of a month', () => readMonth(getTodayKey(), role, month, year));
