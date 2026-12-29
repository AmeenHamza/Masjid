import { parsePrayerTimeToMinutes, type PrayerKey } from '@/features/prayer-times/prayer-activity';
import { KARACHI_OFFSET_MS } from '@/features/prayer-times/prayer-moment';

/**
 * The light of the courtyard follows the sun over Karachi, not the last prayer:
 * a mosque may pray Zohar an hour after noon, and the morning is not dawn.
 * All times are minutes since midnight.
 */
export type Scene = PrayerKey | 'morning' | 'dusk';
export type Sky = { scene: Scene; /** 1 at Zohar, 0 on the horizon, below 0 when it cannot be seen. */ height: number };

type Slots = Partial<Record<PrayerKey, number>>;
/** The scenes of one day with their first minute, in order. Before the first one it is night. */
export type SkyPlan = { sunrise: number; sunset: number; zohar: number; juma: number; starts: Array<[Scene, number]> };

const FRIDAY = 5;
/** How far the sun sinks, so that nothing of it is seen over the wall. */
const HIDDEN = -0.25;
const MINUTES_TO_HIDE = 12;

const limit = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** Sunrise and sunset by the season, right to a few minutes. For days when the source of Maghrib gives no answer. */
export function estimateSun(day: string): { sunrise: number; sunset: number } {
  const LATITUDE = (24.86 * Math.PI) / 180;
  const LONGITUDE = 67.01;
  const [year, month, date] = day.split('-').map(Number);
  const dayOfYear = (Date.UTC(year, month - 1, date) - Date.UTC(year, 0, 0)) / 86_400_000;
  const season = (2 * Math.PI * (dayOfYear - 81)) / 365;
  const clockShift = 9.87 * Math.sin(2 * season) - 7.53 * Math.cos(season) - 1.5 * Math.sin(season);
  const tilt = ((23.45 * Math.PI) / 180) * Math.sin(season);
  const noon = 720 + 4 * (75 - LONGITUDE) - clockShift;
  // The sun is seen a little below the horizon, because the air bends its light.
  const halfDay = (4 * 180 * Math.acos((Math.sin((-0.833 * Math.PI) / 180) - Math.sin(LATITUDE) * Math.sin(tilt)) / (Math.cos(LATITUDE) * Math.cos(tilt)))) / Math.PI;
  return { sunrise: Math.round(noon - halfDay), sunset: Math.round(noon + halfDay) };
}

/** Every prayer time is optional and may be wrong: each scene still stays near its place at the sun, and in order. */
export function planSky(slots: Slots, sun: { sunrise: string | null; maghrib: string } | null, day: string): SkyPlan {
  const estimate = estimateSun(day);
  const near = (known: string | null | undefined, expected: number) => {
    const minutes = parsePrayerTimeToMinutes(known ?? undefined);
    return minutes !== null && Math.abs(minutes - expected) <= 30 ? minutes : expected;
  };
  const sunrise = near(sun?.sunrise, estimate.sunrise);
  const sunset = near(sun?.maghrib, estimate.sunset);
  const noon = (minutes?: number) => limit(minutes ?? 750, 690, 840);
  return {
    sunrise,
    sunset,
    zohar: noon(slots.zohar),
    juma: noon(slots.juma ?? slots.zohar),
    starts: [
      ['fajr', limit(slots.fajr ?? sunrise - 80, sunrise - 120, sunrise - 20)],
      ['morning', sunrise + 10],
      ['asr', limit(slots.asr ?? sunset - 110, 870, sunset - 90)],
      ['maghrib', sunset - 30],
      ['dusk', sunset + 35],
      ['isha', limit(slots.isha ?? sunset + 80, sunset + 60, sunset + 120)]
    ]
  };
}

export function getSky(plan: SkyPlan, now: number): Sky {
  const clock = new Date(now + KARACHI_OFFSET_MS);
  const minutes = clock.getUTCHours() * 60 + clock.getUTCMinutes();
  const isFriday = clock.getUTCDay() === FRIDAY;
  const noon = isFriday ? plan.juma : plan.zohar;
  let scene: Scene = 'isha';
  for (const [name, start] of plan.starts) if (minutes >= start) scene = name;
  if (scene === 'morning' && minutes >= noon) scene = isFriday ? 'juma' : 'zohar';

  const { sunrise, sunset } = plan;
  const height = minutes < sunrise ? Math.max(HIDDEN, (HIDDEN * (sunrise - minutes)) / MINUTES_TO_HIDE)
    : minutes > sunset ? Math.max(HIDDEN, (HIDDEN * (minutes - sunset)) / MINUTES_TO_HIDE)
    : Math.sin((Math.PI / 2) * (minutes < noon ? (minutes - sunrise) / (noon - sunrise) : (sunset - minutes) / (sunset - noon)));
  return { scene, height: Math.round(height * 1000) / 1000 };
}

/** The sky while a visitor looks at one prayer. */
export const PRAYER_SKIES: Record<PrayerKey, Sky> = {
  fajr: { scene: 'fajr', height: 0.05 },
  zohar: { scene: 'zohar', height: 1 },
  juma: { scene: 'juma', height: 1 },
  asr: { scene: 'asr', height: 0.6 },
  maghrib: { scene: 'maghrib', height: 0.05 },
  isha: { scene: 'isha', height: HIDDEN }
};

export function showSky({ scene, height }: Sky) {
  const page = document.documentElement;
  page.dataset.scene = scene;
  page.style.setProperty('--sun-height', String(height));
}

/** The same as getSky and showSky, run before the page is painted, because the page is stored. A test compares both. */
export const buildSkyScript = (plan: SkyPlan) =>
  `(function(p){var n=new Date(Date.now()+${KARACHI_OFFSET_MS}),m=n.getUTCHours()*60+n.getUTCMinutes(),f=n.getUTCDay()==${FRIDAY},z=f?p.juma:p.zohar,r=p.sunrise,e=p.sunset,s='isha';p.starts.forEach(function(x){if(m>=x[1])s=x[0]});if(s=='morning'&&m>=z)s=f?'juma':'zohar';var h=m<r?Math.max(${HIDDEN},${HIDDEN}*(r-m)/${MINUTES_TO_HIDE}):m>e?Math.max(${HIDDEN},${HIDDEN}*(m-e)/${MINUTES_TO_HIDE}):Math.sin(Math.PI/2*(m<z?(m-r)/(z-r):(e-m)/(e-z))),d=document.documentElement;d.dataset.scene=s;d.style.setProperty('--sun-height',String(Math.round(h*1000)/1000))})(${JSON.stringify(plan)})`;
