import { describe, expect, it } from 'vitest';
import type { StaffAttendanceMonth } from '@/features/staff/attendance';
import { countStatus, getDueTimes, hideComingInMonth, hideComingPrayers } from '@/features/staff/prayer-due';

const TIMES = { fajr: '05:15', zohar: '13:30', asr: '17:00', maghrib: '17:52', isha: '20:30', juma: '13:45' };
const DAY = '2026-12-29';
const at = (time: string, day = DAY) => Date.parse(`${day}T${time}:00+05:00`);
const saved = { fajr: 'Present', zohar: 'Absent', asr: 'Present', maghrib: 'Absent', isha: 'Present' } as const;
const due = getDueTimes(TIMES, DAY);
const show = (time: string) => Object.values(hideComingPrayers(saved, DAY, due, at(time))).join(' ');

describe('attendance of prayers that are still to come', () => {
  it('shows "later" until the time has come, whatever is saved', () => {
    expect(show('00:05')).toBe('Later Later Later Later Later');
    expect(show('15:44')).toBe('Present Absent Later Later Later');
    expect(show('16:59')).toBe('Present Absent Later Later Later');
    expect(show('17:00')).toBe('Present Absent Present Later Later');
    expect(show('23:59')).toBe('Present Absent Present Absent Present');
  });

  it('never shows the marks of a page stored yesterday as those of today', () => {
    expect(Object.values(hideComingPrayers(saved, DAY, due, at('10:00', '2026-12-30')))).toEqual(Array(5).fill('Later'));
  });

  it('uses the time of Juma on Fridays, and estimates a missing time', () => {
    expect(getDueTimes(TIMES, '2027-01-01').zohar).toBe(13 * 60 + 45);
    const guessed = getDueTimes({ fajr: '', zohar: '', asr: '', maghrib: '', isha: '', juma: '' }, DAY);
    expect(guessed.fajr).toBeGreaterThan(300);
    expect(guessed.asr).toBeGreaterThan(15.5 * 60);
    expect(Object.values(guessed)).toEqual(Object.values(guessed).sort((a, b) => a - b));
  });

  it('leaves the coming prayers of today out of the month and its totals', () => {
    const day = (dateKey: string) => ({ dateKey, recordId: null, prayers: { ...saved }, note: '' });
    const month: StaffAttendanceMonth = { role: 'Imam', staffName: 'Test', month: 12, year: 2026, days: [day(DAY), day('2026-12-28')], summary: { daysCounted: 2, fajr: 2, zohar: 0, asr: 2, maghrib: 0, isha: 2 } };
    const shown = hideComingInMonth(month, DAY, due, at('15:44'));
    expect(shown.days[0].prayers).toEqual({ fajr: 'Present', zohar: 'Absent', asr: 'Later', maghrib: 'Later', isha: 'Later' });
    expect(shown.days[1].prayers).toEqual(saved);
    expect(shown.summary).toMatchObject({ fajr: 2, zohar: 0, asr: 1, maghrib: 0, isha: 1 });
    expect((['zohar', 'asr', 'maghrib'] as const).map((prayer) => countStatus(shown, prayer, 'Absent'))).toEqual([2, 0, 1]);
    expect(month.summary.asr).toBe(2);
    shown.days[1].prayers.zohar = 'NotMarked';
    expect([countStatus(shown, 'zohar', 'Absent'), countStatus(shown, 'zohar', 'NotMarked')]).toEqual([1, 1]);
  });
});
