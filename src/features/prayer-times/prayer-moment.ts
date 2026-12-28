import { parsePrayerTimeToMinutes, type PrayerKey } from '@/features/prayer-times/prayer-activity';

const DAY_MINUTES = 1440;
/** Pakistan is always five hours ahead, without summer time. */
const KARACHI_OFFSET_MS = 18_000_000;
const FRIDAY = 5;

export const PRAYERS: readonly PrayerKey[] = ['fajr', 'zohar', 'asr', 'maghrib', 'isha', 'juma'];

export type PrayerMoment = { /** The period we are in, which gives the sky its light. */ current: PrayerKey; next: PrayerKey; secondsLeft: number };

type Slots = Partial<Record<PrayerKey, number>>;

export function getPrayerSlots(prayers: Record<PrayerKey, string>): Slots {
  const known = PRAYERS.map((key) => [key, parsePrayerTimeToMinutes(prayers[key])] as const).filter(([, minutes]) => minutes !== null);
  return Object.fromEntries(known);
}

/** Null when no time is known. On Fridays Juma takes the place of Zohar. */
export function getPrayerMoment(slots: Slots, now: number): PrayerMoment | null {
  const clock = new Date(now + KARACHI_OFFSET_MS);
  const seconds = clock.getUTCHours() * 3600 + clock.getUTCMinutes() * 60 + clock.getUTCSeconds();
  const absent: PrayerKey = clock.getUTCDay() === FRIDAY && slots.juma !== undefined ? 'zohar' : 'juma';
  const today = PRAYERS.filter((key) => key !== absent && slots[key] !== undefined).sort((a, b) => slots[a]! - slots[b]!);
  if (!today.length) return null;

  const next = today.find((key) => slots[key]! * 60 > seconds) ?? today[0];
  const current = today[(today.indexOf(next) + today.length - 1) % today.length];
  const daySeconds = DAY_MINUTES * 60;
  return { current, next, secondsLeft: (slots[next]! * 60 - seconds + daySeconds) % daySeconds || daySeconds };
}

/**
 * The same choice as in getPrayerMoment, run before the page is painted: the
 * page is stored, so only the browser knows what time it is. A test compares both.
 */
export const buildMomentScript = (slots: Slots) =>
  `(function(t){var n=new Date(Date.now()+${KARACHI_OFFSET_MS}),s=n.getUTCHours()*3600+n.getUTCMinutes()*60+n.getUTCSeconds(),x=n.getUTCDay()==${FRIDAY}&&t.juma!=null?'zohar':'juma',k=Object.keys(t).filter(function(p){return p!=x}).sort(function(a,b){return t[a]-t[b]});if(!k.length)return;var i=k.findIndex(function(p){return t[p]*60>s});if(i<0)i=0;var d=document.documentElement.dataset;d.shown=k[i];d.scene=k[(i+k.length-1)%k.length]})(${JSON.stringify(slots)})`;

export function formatCountdown(seconds: number) {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${Math.floor(seconds / 3600)}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;
}
