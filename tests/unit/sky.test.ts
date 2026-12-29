import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildSkyScript, estimateSun, getSky, planSky, type Scene } from '@/features/courtyard/sky';

const SLOTS = { fajr: 355, zohar: 810, asr: 975, maghrib: 1071, isha: 1155, juma: 825 };
const SUN = { sunrise: '07:16', maghrib: '17:51' };
const DAY = '2026-12-29';
const at = (clock: string, day = DAY) => Date.parse(`${day}T${clock}:00+05:00`);
const plan = planSky(SLOTS, SUN, DAY);
const ORDER: Scene[] = ['fajr', 'morning', 'zohar', 'asr', 'maghrib', 'dusk', 'isha'];

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the sky over the courtyard', () => {
  it.each([
    ['02:00', 'isha'], ['05:54', 'isha'], ['06:00', 'fajr'], ['07:20', 'fajr'], ['07:30', 'morning'], ['10:00', 'morning'], ['12:21', 'morning'],
    ['13:30', 'zohar'], ['15:00', 'zohar'], ['16:15', 'asr'], ['17:30', 'maghrib'], ['18:15', 'maghrib'], ['18:40', 'dusk'], ['19:15', 'isha'], ['21:00', 'isha']
  ])('at %s shows %s', (clock, scene) => expect(getSky(plan, at(clock)).scene).toBe(scene));

  it('lets the sun climb until Zohar and sink until Maghrib', () => {
    const height = (clock: string) => getSky(plan, at(clock)).height;
    const climb = ['07:16', '07:30', '10:00', '12:21', '13:30'].map(height);
    expect(climb).toEqual([...climb].sort((a, b) => a - b));
    expect([climb[0], climb.at(-1)]).toEqual([0, 1]);
    expect(height('12:21')).toBeGreaterThan(0.9);
    const fall = ['13:30', '15:00', '16:15', '17:30', '17:51', '18:03'].map(height);
    expect(fall).toEqual([...fall].sort((a, b) => b - a));
    for (const night of ['02:00', '06:00', '18:15', '21:00']) expect(height(night)).toBe(-0.25);
  });

  it('gives Friday noon to Juma', () => {
    expect(getSky(plan, at('13:40', '2026-12-25')).scene).toBe('morning');
    expect(getSky(plan, at('13:50', '2026-12-25')).scene).toBe('juma');
  });

  it('knows the season without the source, to a few minutes', () => {
    const minutes = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));
    // Karachi: the shortest and longest day, and both days in between.
    for (const [day, sunrise, sunset] of [['2026-12-21', '07:12', '17:48'], ['2026-06-21', '05:42', '19:24'], ['2026-03-20', '06:36', '18:44'], ['2026-09-23', '06:21', '18:28']]) {
      const sun = estimateSun(day);
      expect(Math.abs(sun.sunrise - minutes(sunrise)), day).toBeLessThanOrEqual(5);
      expect(Math.abs(sun.sunset - minutes(sunset)), day).toBeLessThanOrEqual(5);
    }
  });

  it('uses the season for whatever the source does not say or says wrongly', () => {
    const estimate = estimateSun(DAY);
    expect(planSky(SLOTS, null, DAY)).toMatchObject(estimate);
    expect(planSky(SLOTS, { sunrise: null, maghrib: '17:51' }, DAY)).toMatchObject({ sunrise: estimate.sunrise, sunset: 1071 });
    expect(planSky(SLOTS, { sunrise: '00:00', maghrib: '03:00' }, DAY)).toMatchObject(estimate);
  });

  it('keeps every scene in its order on every day of the year, whatever the stored times are', () => {
    const all = (value: number) => ({ fajr: value, zohar: value, asr: value, maghrib: value, isha: value, juma: value });
    for (const slots of [{}, SLOTS, { ...SLOTS, fajr: 315, asr: 1020, isha: 1230 }, all(1), all(720), all(1439)]) {
      for (let count = 0; count < 366; count += 5) {
        const start = at('00:00', '2026-01-01') + count * 86_400_000;
        const today = planSky(slots, null, new Date(start + 18_000_000).toISOString().slice(0, 10));
        const seen: Scene[] = [];
        for (let minute = 0; minute < 1440; minute += 5) {
          const { scene } = getSky(today, start + minute * 60_000);
          const name = scene === 'juma' ? 'zohar' : scene;
          if (seen.at(-1) !== name) seen.push(name);
        }
        expect(seen).toEqual(['isha', ...ORDER]);
      }
    }
  });

  it('chooses the same before the page is painted', () => {
    for (const today of [plan, planSky({}, null, '2026-06-21')]) {
      for (let minute = 0; minute < 7 * 1440; minute += 7) {
        const now = at('00:00') + minute * 60_000;
        const dataset: Record<string, string> = {};
        const setProperty = vi.fn();
        vi.stubGlobal('document', { documentElement: { dataset, style: { setProperty } } });
        vi.spyOn(Date, 'now').mockReturnValue(now);
        new Function(buildSkyScript(today))();
        const { scene, height } = getSky(today, now);
        expect(dataset).toEqual({ scene });
        expect(setProperty).toHaveBeenCalledWith('--sun-height', String(height));
      }
    }
  });
});
