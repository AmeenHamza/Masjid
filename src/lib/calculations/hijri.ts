/** The admin may move the Islamic date by this many days, because the moon is sighted locally. */
export const MAX_HIJRI_OFFSET = 2;

export type HijriDate = { day: number; month: number; year: number };

const DAY_MS = 86_400_000;
const hijri = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', day: 'numeric', month: 'numeric', year: 'numeric' });

/** The calculated Islamic date of a YYYY-MM-DD day, moved by the days the admin chose. Months count from 1. */
export function getHijriDate(day: string, offset = 0): HijriDate {
  const parts = Object.fromEntries(hijri.formatToParts(new Date(Date.parse(`${day}T00:00:00Z`) + offset * DAY_MS)).map((part) => [part.type, part.value]));
  return { day: Number(parts.day), month: Number(parts.month), year: Number.parseInt(parts.year, 10) };
}

/** "Tuesday, 29 December 2026", or the same in Urdu. */
export function formatLongDate(day: string, locale: 'en' | 'ur' = 'en'): string {
  return new Intl.DateTimeFormat(locale === 'ur' ? 'ur-PK' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`));
}
