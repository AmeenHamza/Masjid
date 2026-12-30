import { FIRST_TABLE_DAY, FIRST_TABLE_YEAR, MOON_TABLE } from './moon-table';

/** The admin may move the Islamic date by this many days, because the moon is sighted, not calculated. */
export const MAX_HIJRI_OFFSET = 2;
/** The ninth month. */
export const RAMADAN = 9;

export type HijriDate = { day: number; month: number; year: number };
/** The days today's date was moved, and the month ("1448-07") whose beginning differs because of that. Other months stay as calculated. */
export type HijriCorrection = { hijriOffset: number; hijriMonth: string };

const DAY_MS = 86_400_000;
const LONGEST_MONTH = 30;
const toDay = (day: string) => Date.parse(`${day}T00:00:00Z`) / DAY_MS;

/** The first day of every month in the table, and the first day after it. */
const STARTS = [...MOON_TABLE].reduce((starts, digit) => [...starts, starts[starts.length - 1] + 29 + Number(digit)], [toDay(FIRST_TABLE_DAY)]);
const nameMonth = (index: number) => `${FIRST_TABLE_YEAR + Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;

const saudi = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', day: 'numeric', month: 'numeric', year: 'numeric' });

/** Outside the table: the calculated calendar of Saudi Arabia, a day later, which is how it mostly is in Pakistan. */
function getDistantDate(day: number): HijriDate {
  const parts = Object.fromEntries(saudi.formatToParts(new Date((day - 1) * DAY_MS)).map((part) => [part.type, part.value]));
  return { day: Number(parts.day), month: Number(parts.month), year: Number.parseInt(parts.year, 10) };
}

function findMonth(day: number, getStart: (index: number) => number) {
  let index = STARTS.length - 1;
  while (index >= 0 && getStart(index) > day) index -= 1;
  return index;
}

/** The Islamic date in Karachi on a YYYY-MM-DD day. Months count from 1. */
export function getHijriDate(date: string, correction?: HijriCorrection | null): HijriDate {
  const day = toDay(date);
  if (day < STARTS[0] || day >= STARTS[STARTS.length - 1]) return getDistantDate(day);
  const getStart = (index: number) => STARTS[index] - (correction && nameMonth(index) === correction.hijriMonth ? correction.hijriOffset : 0);
  const index = Math.max(0, findMonth(day, getStart));
  return { day: Math.min(LONGEST_MONTH, day - getStart(index) + 1), month: (index % 12) + 1, year: FIRST_TABLE_YEAR + Math.floor(index / 12) };
}

/** The correction that moves the date of this day. A later date on the last days of a month can mean that the next one has already begun. */
export function makeHijriCorrection(date: string, hijriOffset: number): HijriCorrection {
  const day = toDay(date);
  return { hijriOffset, hijriMonth: nameMonth(Math.max(0, findMonth(day + Math.max(0, hijriOffset), (index) => STARTS[index]))) };
}

/** "Tuesday, 29 December 2026", or the same in Urdu. */
export function formatLongDate(day: string, locale: 'en' | 'ur' = 'en'): string {
  return new Intl.DateTimeFormat(locale === 'ur' ? 'ur-PK' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`));
}
