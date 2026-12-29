import { Body, Observer, SearchRiseSet } from 'astronomy-engine';
import { describe, expect, it } from 'vitest';
import { getMaghrib, isNearSunset } from '@/features/prayer-times/maghrib';
import { getSun, KARACHI_CENTRE } from '@/features/prayer-times/sun';
import { getPrayersOn } from '@/features/pwa/prayer-store';

const DAY_MS = 86_400_000;
const KARACHI_MS = 5 * 3_600_000;
const NO_TIMES = { fajr: '', zohar: '', asr: '', maghrib: '', isha: '', juma: '' };

describe('sunset worked out on our own server', () => {
  it('is within a minute of an astronomy package on every day of eight years', () => {
    const { latitude, longitude } = KARACHI_CENTRE;
    const observer = new Observer(latitude, longitude, 0);
    let largest = 0;
    for (let start = Date.UTC(2026, 0, 1); start < Date.UTC(2034, 0, 1); start += DAY_MS) {
      const day = new Date(start).toISOString().slice(0, 10);
      const sun = getSun(day);
      const exact = (direction: 1 | -1) => (SearchRiseSet(Body.Sun, observer, direction, new Date(start - KARACHI_MS), 1)!.date.getTime() - start + KARACHI_MS) / 60_000;
      largest = Math.max(largest, Math.abs(sun.sunset - exact(-1)), Math.abs(sun.sunrise - exact(1)));
    }
    expect(largest).toBeLessThan(1);
  });

  it('gives the known times of the shortest and the longest day', () => {
    expect(getMaghrib('2026-12-21', { ...KARACHI_CENTRE, minutes: 0 })).toBe('17:48');
    expect(getMaghrib('2026-06-21', { ...KARACHI_CENTRE, minutes: 0 })).toBe('19:24');
  });

  it('adds and subtracts minutes, and follows the place', () => {
    const at = (values: object) => getMaghrib('2026-12-29', { ...KARACHI_CENTRE, minutes: 0, ...values });
    expect([at({}), at({ minutes: 3 }), at({ minutes: -2 })]).toEqual(['17:52', '17:55', '17:50']);
    // Lahore lies further east and north, so the sun sets earlier.
    expect(at({ latitude: 31.55, longitude: 74.34 }) < at({})).toBe(true);
  });

  it('refuses a time by hand that cannot be Maghrib', () => {
    const check = (time: string) => isNearSunset(time, '2026-12-29', KARACHI_CENTRE);
    expect(['17:52', '18:10', '5:55 PM', '05:52', '20:00', ''].map(check)).toEqual([true, true, true, false, false, false]);
  });

  it('works on a phone without connection, and leaves a time set by hand alone', () => {
    const stored = { day: '2026-12-01', prayers: { ...NO_TIMES, fajr: '05:30', maghrib: '17:43' } };
    expect(getPrayersOn('2026-12-29', { ...stored, sun: { ...KARACHI_CENTRE, minutes: 0 } })).toMatchObject({ fajr: '05:30', maghrib: '17:52' });
    expect(getPrayersOn('2026-12-29', stored).maghrib).toBe('17:43');
    // Hidden or unknown then: stays so.
    expect(getPrayersOn('2026-12-29', { day: '2026-12-01', prayers: NO_TIMES, sun: { ...KARACHI_CENTRE, minutes: 0 } }).maghrib).toBe('');
  });
});
