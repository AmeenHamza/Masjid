/** "Today" and "this month" always mean the masjid's clock, never the server's or the browser's. */
export const MASJID_TIME_ZONE = 'Asia/Karachi';

export type Period = { month: number; year: number };

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

const masjidDate = new Intl.DateTimeFormat('en-US', {
  timeZone: MASJID_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});

/** YYYY-MM-DD in Karachi. A plain YYYY-MM-DD string is already a calendar day and is returned as is. */
export function toDateKey(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  const raw = value instanceof Date ? value : String(value).trim();
  if (typeof raw === 'string' && DATE_ONLY.test(raw)) return raw;

  const date = raw instanceof Date ? raw : new Date(raw);
  if (Number.isNaN(date.getTime())) return null;
  const parts = Object.fromEntries(masjidDate.formatToParts(date).map((part) => [part.type, part.value]));
  return `${parts.year.padStart(4, '0')}-${parts.month}-${parts.day}`;
}

export function getTodayKey(now: Date = new Date()): string {
  return toDateKey(now) as string;
}

export function getPeriodOf(value: unknown): Period | null {
  const key = toDateKey(value);
  return key ? { month: Number(key.slice(5, 7)), year: Number(key.slice(0, 4)) } : null;
}

export function getCurrentPeriod(now: Date = new Date()): Period {
  return getPeriodOf(now) as Period;
}

export function getPreviousPeriod({ month, year }: Period): Period {
  return month === 1 ? { month: 12, year: year - 1 } : { month: month - 1, year };
}

export function getNextPeriod({ month, year }: Period): Period {
  return month === 12 ? { month: 1, year: year + 1 } : { month: month + 1, year };
}

/**
 * Rent for a month is collected during the following month, so every shop
 * figure on the site is shown one month behind everything else.
 */
export function getShopRentPeriod(period: Period = getCurrentPeriod()): Period {
  return getPreviousPeriod(period);
}

/** Sortable number for a month: a later month always has a higher rank. */
export function getPeriodRank(record: { month?: unknown; year?: unknown }): number {
  return Number(record.year ?? 0) * 12 + Number(record.month ?? 0);
}

export function isInPeriod(record: { month?: unknown; year?: unknown }, period: Period): boolean {
  return Number(record.month) === period.month && Number(record.year) === period.year;
}

export function getMonthName(month: unknown): string {
  return MONTH_NAMES[Number(month) - 1] ?? '-';
}

export function formatMonthName(month: number, locale: 'en' | 'ur' = 'en'): string {
  if (locale === 'en') return getMonthName(month);
  return new Intl.DateTimeFormat('ur-PK', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, month - 1, 1)));
}

/** "July 2026", or the same in Urdu. */
export function formatPeriod({ month, year }: Period, locale: 'en' | 'ur' = 'en'): string {
  return `${formatMonthName(month, locale)} ${year}`;
}

/** 0 means "all" for both month and year, as in the page filters. */
export function buildPeriodLabel(month: number, year: number): string {
  if (month && year) return `${getMonthName(month)} ${year}`;
  if (year) return `Year ${year}`;
  if (month) return getMonthName(month);
  return 'All Records';
}

/** Reads ?month=. Missing or invalid gives the fallback; an explicit 0 means "All Months". */
export function parseMonthParam(value: unknown, fallback: number): number {
  if (value === undefined) return fallback;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 12 ? parsed : fallback;
}

/** Reads ?year=. An explicit 0 means "All Years"; 26 is read as 2026. */
export function parseYearParam(value: unknown, fallback: number): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return fallback;
  if (parsed === 0 || parsed >= 1900) return parsed;
  return parsed > 0 && parsed < 100 ? 2000 + parsed : fallback;
}

/** "05 Aug 2026" for the calendar day in Karachi, or `fallback` if there is no usable date. */
export function formatDate(value: unknown, options: { locale?: string; fallback?: string; minYear?: number } = {}): string {
  const { locale = 'en-GB', fallback = '-', minYear } = options;
  const key = toDateKey(value);
  if (!key) return value ? String(value) : fallback;
  if (minYear && Number(key.slice(0, 4)) < minYear) return fallback;
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(new Date(`${key}T00:00:00Z`));
}

/** For reports: a missing date, or one too old to be real, is shown as 00-00-0000. */
export function formatReportDate(value: unknown): string {
  return toDateKey(value) ? formatDate(value, { fallback: '00-00-0000', minYear: 2000 }) : '00-00-0000';
}
