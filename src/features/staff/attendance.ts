// Only the three default roles are surfaced on the public frontend.
// Admin-created custom roles are still fully supported internally and
// stored on staff records; they just don't add new frontend categories.
export const STAFF_ROLES = ['Imam', 'Muazzin', 'Khadim'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const PRAYER_ORDER = ['fajr', 'zohar', 'asr', 'maghrib', 'isha'] as const;
export type PrayerKey = (typeof PRAYER_ORDER)[number];

// Only Present and Absent are ever stored. How a prayer without either is shown,
// a super admin decides (see site-options).
export type AttendanceStatus = 'Present' | 'Absent';
export type MarkedStatus = AttendanceStatus | 'NotMarked';

/** Where the attendance of each prayer is stored. */
export const ATTENDANCE_FIELDS = {
  fajr: 'fajrAttendance',
  zohar: 'zoharAttendance',
  asr: 'asrAttendance',
  maghrib: 'maghribAttendance',
  isha: 'ishaAttendance'
} as const satisfies Record<PrayerKey, string>;

export type RoleTodayStatus = {
  role: StaffRole;
  staffName: string | null;
  dateKey: string;
  prayers: Record<PrayerKey, MarkedStatus>;
};

export type StaffAttendanceDay = {
  dateKey: string;
  recordId: string | null;
  prayers: Record<PrayerKey, MarkedStatus>;
  note: string;
};

export type StaffAttendanceMonth = {
  role: StaffRole;
  staffName: string | null;
  month: number;
  year: number;
  days: StaffAttendanceDay[];
  summary: {
    daysCounted: number;
    fajr: number;
    zohar: number;
    asr: number;
    maghrib: number;
    isha: number;
  };
};
