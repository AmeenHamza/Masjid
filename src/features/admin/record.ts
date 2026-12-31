import { getFieldsOf, type FieldConfig } from '@/features/admin/resource-config';
import { minutesToCanonical24, parsePrayerTimeToMinutes } from '@/features/prayer-times/prayer-activity';
import { getCurrentPeriod, getTodayKey, toDateKey } from '@/lib/calculations';

export type AdminRecord = Record<string, unknown>;

/** Kept by the database for itself; never shown. */
export const HIDDEN_KEYS = new Set(['_id', '__v', 'addedBy', 'createdAt', 'updatedAt', 'deletedAt', 'deletedBy', 'deleteGroup', 'deletedOpeningBalance']);

/** Left out when empty: 0 is not a paper size. */
const OMITTED_WHEN_EMPTY = new Set(['paperWidth', 'paperHeight', 'paperSize']);

export function getNewRecordDefaults(resourceKey: string): AdminRecord {
  const { month, year } = getCurrentPeriod();
  const today = getTodayKey();

  switch (resourceKey) {
    case 'income-records':
    case 'expense-records':
    case 'donations':
    case 'ramadan-donations':
    case 'ramadan-expenses': return { date: today, month, year };
    case 'fitrah-records': return { year, membersCount: 1 };
    case 'prayer-times': return { dateKey: today };
    case 'projects': return { status: 'Incomplete', targetAmount: 0, collectedAmount: 0 };
    case 'gallery': return { mediaType: 'image', order: 0 };
    case 'hero-slides': return { order: 0, active: true };
    case 'announcements': return { style: 'Banner', startDate: today, endDate: today, active: true };
    case 'shop-records': return { buyDate: today, month, year };
    default: return {};
  }
}

/** Older timetables hold "1:30 PM"; the browser's time box only understands "13:30". */
function toTimeInput(value: unknown) {
  const minutes = parsePrayerTimeToMinutes(value as string);
  return minutes === null ? '' : minutesToCanonical24(minutes);
}

/** What the form shows for a record: every field has a value the browser can edit. */
export function toFormValues(fields: FieldConfig[], record: AdminRecord): AdminRecord {
  return Object.fromEntries(fields.map(({ name, type }) => {
    const value = record[name];
    if (type === 'checkbox') return [name, Boolean(value)];
    if (type === 'date') return [name, toDateKey(value) ?? ''];
    if (type === 'time') return [name, toTimeInput(value)];
    return [name, value ?? ''];
  }));
}

/** What is sent to the server for the values of the form. */
export function toPayload(fields: FieldConfig[], values: AdminRecord): AdminRecord {
  return Object.fromEntries(getFieldsOf(fields, values)
    .filter(({ name }) => !(OMITTED_WHEN_EMPTY.has(name) && !values[name]))
    .map(({ name, type }) => {
      const value = values[name];
      if (type === 'number') return [name, Number(value ?? 0)];
      if (type === 'checkbox') return [name, Boolean(value)];
      return [name, value];
    }));
}

export const isMoneyField = (name: string) => /amount$/i.test(name) || ['monthlyRent', 'previousBalance', 'previousCredit', 'buyRate'].includes(name);

/** Newest first; staff records carry a date, older ones may only have createdAt. */
export function getRecordDate(record: AdminRecord): string {
  return toDateKey(record.dateKey ?? record.createdAt) ?? '';
}

/** Every value once, in alphabetical order, for a list to filter by. */
export function listValues(records: AdminRecord[], key: string): string[] {
  return [...new Set(records.map((record) => String(record[key] ?? '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}
