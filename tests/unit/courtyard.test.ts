import { existsSync, mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { prepareSampleImages } from '../../scripts/sample-images';
import { buildMomentScript, formatCountdown, getPrayerMoment, getPrayerSlots } from '@/features/prayer-times/prayer-moment';
import { isSamplePicture, readTitle, writtenIn } from '@/features/content/written-words';

const slots = getPrayerSlots({ fajr: '05:15', zohar: '13:30', asr: '17:00', maghrib: '18:45', isha: '20:30', juma: '13:45' });
/** 24 December 2026 is a Thursday. */
const at = (day: number, clock: string) => Date.parse(`2026-12-${day}T${clock}+05:00`);

describe('the prayer the courtyard shows', () => {
  it('knows the period, the next prayer and the time left', () => {
    expect(getPrayerMoment(slots, at(24, '17:00:00'))).toEqual({ current: 'asr', next: 'maghrib', secondsLeft: 6300 });
    expect(getPrayerMoment(slots, at(24, '18:44:59'))).toEqual({ current: 'asr', next: 'maghrib', secondsLeft: 1 });
    expect(getPrayerMoment(slots, at(24, '23:15:00'))).toEqual({ current: 'isha', next: 'fajr', secondsLeft: 6 * 3600 });
    expect(getPrayerMoment(slots, at(24, '04:15:00'))).toEqual({ current: 'isha', next: 'fajr', secondsLeft: 3600 });
  });

  it('shows Juma instead of Zohar on Fridays only', () => {
    expect(getPrayerMoment(slots, at(24, '12:00:00'))?.next).toBe('zohar');
    expect(getPrayerMoment(slots, at(25, '13:35:00'))).toMatchObject({ current: 'fajr', next: 'juma' });
    expect(getPrayerMoment({ ...slots, juma: undefined }, at(25, '12:00:00'))?.next).toBe('zohar');
  });

  it('shows nothing without times', () => {
    expect(getPrayerMoment({}, at(24, '12:00:00'))).toBeNull();
    expect(formatCountdown(3909)).toBe('1:05:09');
  });

  it('chooses the same before the page is painted', () => {
    for (const known of [slots, { fajr: 315 }, { isha: 1230, juma: 825 }, {}]) {
      for (let minutes = 0; minutes < 2 * 1440; minutes += 7) {
        const now = at(24, '00:00:00') + minutes * 60_000;
        const dataset: Record<string, string> = {};
        vi.stubGlobal('document', { documentElement: { dataset } });
        vi.spyOn(Date, 'now').mockReturnValue(now);
        new Function(buildMomentScript(known))();
        const moment = getPrayerMoment(known, now);
        expect(dataset).toEqual(moment ? { scene: moment.current, shown: moment.next } : {});
      }
    }
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
});

describe('sample pictures', () => {
  it('exist on previews and never on the live site', () => {
    const target = join(mkdtempSync(join(tmpdir(), 'sample-')), 'sample');
    expect(prepareSampleImages({ VERCEL_ENV: 'preview' }, target)).toBe(true);
    expect(readdirSync(target)).toHaveLength(3);
    expect(prepareSampleImages({ VERCEL_ENV: 'production' }, target)).toBe(false);
    expect(existsSync(target)).toBe(false);
  });

  it('are recognised, and empty titles and the language are too', () => {
    expect(isSamplePicture('/sample/a.jpg')).toBe(true);
    expect(isSamplePicture('https://res.cloudinary.com/x/sample/a.jpg')).toBe(false);
    expect([' . ', '-', '…', 'Hall', 'ہال'].map(readTitle)).toEqual(['', '', '', 'Hall', 'ہال']);
    expect(writtenIn('مسجد 4000').dir).toBe('rtl');
    expect(writtenIn('Hall').lang).toBe('en');
  });
});
