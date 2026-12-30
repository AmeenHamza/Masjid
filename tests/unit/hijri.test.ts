import { describe, expect, it } from 'vitest';
import { readHijriCorrection } from '@/features/home-content/read-text';
import { getHijriDate, makeHijriCorrection } from '@/lib/calculations';

/** First days announced by the Central Ruet-e-Hilal Committee of Pakistan. */
const ANNOUNCED: Record<string, string> = {
  '1445-9': '2024-03-12', '1445-10': '2024-04-10', '1445-12': '2024-06-08', '1446-1': '2024-07-08', '1446-2': '2024-08-07', '1446-3': '2024-09-06',
  '1446-4': '2024-10-05', '1446-5': '2024-11-04', '1446-7': '2025-01-02', '1446-8': '2025-01-31', '1446-9': '2025-03-02', '1446-10': '2025-03-31',
  '1446-12': '2025-05-29', '1447-1': '2025-06-27', '1447-2': '2025-07-27', '1447-3': '2025-08-26', '1447-4': '2025-09-25', '1447-5': '2025-10-24',
  '1447-6': '2025-11-23', '1447-7': '2025-12-22', '1447-9': '2026-02-19', '1447-10': '2026-03-21', '1447-11': '2026-04-19', '1447-12': '2026-05-18',
  '1448-1': '2026-06-17', '1448-2': '2026-07-16', '1448-3': '2026-08-15', '1448-4': '2026-09-13', '1448-5': '2026-10-13', '1448-6': '2026-11-12', '1448-7': '2026-12-11'
};
const addDays = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const write = ({ day, month, year }: ReturnType<typeof getHijriDate>) => `${day}/${month}/${year}`;

describe('the Islamic date in Karachi', () => {
  it('is 19 Rajab on 29 December 2026', () => {
    expect(getHijriDate('2026-12-28')).toEqual({ day: 18, month: 7, year: 1448 });
    expect(getHijriDate('2026-12-29')).toEqual({ day: 19, month: 7, year: 1448 });
  });

  it('matches the announced beginnings of 27 of 31 months, and is a day off in the others', () => {
    const misses = Object.entries(ANNOUNCED).filter(([month, day]) => write(getHijriDate(day)) !== `1/${month.split('-')[1]}/${month.split('-')[0]}`);
    expect(misses).toHaveLength(4);
    for (const [, day] of misses) expect(getHijriDate(day).day).toBe(2);
  });

  it('goes on day by day through the whole table and beyond both ends', () => {
    let last = getHijriDate('2023-06-01');
    for (let index = 1; index < 13_500; index += 1) {
      const next = getHijriDate(addDays('2023-06-01', index));
      const isNextDay = next.month === last.month && next.day === last.day + 1;
      const isNewMonth = next.day === 1 && last.day >= 29 && next.month === (last.month % 12) + 1;
      // Where the table begins and ends, the other calculation may differ by a day.
      const isJoint = index < 60 || index > 12_700;
      if (!isJoint) expect(isNextDay || isNewMonth, `${write(last)} then ${write(next)}`).toBe(true);
      expect(next.day).toBeLessThanOrEqual(30);
      last = next;
    }
  });
});

describe('the correction of the admin', () => {
  it('moves today and the rest of the month, and leaves the next month as calculated', () => {
    const correction = makeHijriCorrection('2026-12-29', -1);
    expect(correction).toEqual({ hijriOffset: -1, hijriMonth: '1448-07' });
    expect(write(getHijriDate('2026-12-29', correction))).toBe('18/7/1448');
    expect(write(getHijriDate('2027-01-05', correction))).toBe('25/7/1448');
    expect(getHijriDate('2027-01-25', correction)).toEqual(getHijriDate('2027-01-25'));
  });

  it('can make a month begin a day later or earlier than calculated', () => {
    // Rabi al-Awwal 1447 was calculated for 25 August 2025 and announced for the 26th.
    const later = makeHijriCorrection('2025-08-25', -1);
    expect(write(getHijriDate('2025-08-25', later))).toBe('30/2/1447');
    expect(write(getHijriDate('2025-08-26', later))).toBe('1/3/1447');
    expect(write(getHijriDate('2025-09-06', later))).toBe('12/3/1447');
    const [day, length] = ['2026-12-10', getHijriDate('2026-12-10').day];
    const earlier = makeHijriCorrection(day, 1);
    expect(length).toBeGreaterThanOrEqual(29);
    expect(write(getHijriDate(day, earlier))).toBe('1/7/1448');
    expect(write(getHijriDate('2026-12-11', earlier))).toBe('2/7/1448');
  });

  it('ignores a date saved against the old calendar, and "no change"', () => {
    expect(readHijriCorrection({ hijriOffset: -1 })).toBeNull();
    expect(readHijriCorrection({ hijriOffset: 0, hijriMonth: '1448-07' })).toBeNull();
    expect(readHijriCorrection()).toBeNull();
  });
});
