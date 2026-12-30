import { parsePrayerTimeToMinutes, type PrayerKey } from '@/features/prayer-times/prayer-activity';

const DAY_MINUTES = 1440;
/** Pakistan is always five hours ahead, without summer time. */
export const KARACHI_OFFSET_MS = 18_000_000;
const FRIDAY = 5;

export const PRAYERS: readonly PrayerKey[] = ['fajr', 'zohar', 'asr', 'maghrib', 'isha', 'juma'];

export type PrayerMoment = { next: PrayerKey; secondsLeft: number };

type Slots = Partial<Record<PrayerKey, number>>;

export function getPrayerSlots(prayers: Record<PrayerKey, string>): Slots {
  const known = PRAYERS.map((key) => [key, parsePrayerTimeToMinutes(prayers[key])] as const).filter(([, minutes]) => minutes !== null);
  return Object.fromEntries(known);
}

/** The prayers of a day in their order. `clock` holds Karachi's time in its UTC fields. On Fridays Juma takes the place of Zohar. */
export function getPrayersOfDay(slots: Slots, clock: Date): PrayerKey[] {
  const absent: PrayerKey = clock.getUTCDay() === FRIDAY && slots.juma !== undefined ? 'zohar' : 'juma';
  return PRAYERS.filter((key) => key !== absent && slots[key] !== undefined).sort((a, b) => slots[a]! - slots[b]!);
}

/** Null when no time is known. */
export function getPrayerMoment(slots: Slots, now: number): PrayerMoment | null {
  const clock = new Date(now + KARACHI_OFFSET_MS);
  const seconds = clock.getUTCHours() * 3600 + clock.getUTCMinutes() * 60 + clock.getUTCSeconds();
  const today = getPrayersOfDay(slots, clock);
  if (!today.length) return null;

  const next = today.find((key) => slots[key]! * 60 > seconds) ?? today[0];
  const daySeconds = DAY_MINUTES * 60;
  return { next, secondsLeft: (slots[next]! * 60 - seconds + daySeconds) % daySeconds || daySeconds };
}

/**
 * The same choice as in getPrayerMoment, run before the page is painted: the
 * page is stored, so only the browser knows what time it is. A test compares both.
 */
export const buildMomentScript = (slots: Slots) =>
  `(function(t){var n=new Date(Date.now()+${KARACHI_OFFSET_MS}),s=n.getUTCHours()*3600+n.getUTCMinutes()*60+n.getUTCSeconds(),x=n.getUTCDay()==${FRIDAY}&&t.juma!=null?'zohar':'juma',k=Object.keys(t).filter(function(p){return p!=x}).sort(function(a,b){return t[a]-t[b]});if(!k.length)return;var i=k.findIndex(function(p){return t[p]*60>s});if(i<0)i=0;document.documentElement.dataset.shown=k[i]})(${JSON.stringify(slots)})`;

export function formatCountdown(seconds: number) {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${Math.floor(seconds / 3600)}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;
}
