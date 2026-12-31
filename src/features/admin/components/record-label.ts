import { buildPeriodLabel, formatDate } from '@/lib/calculations';

const NAME_FIELDS = ['shopName', 'title', 'donorName', 'familyName', 'studentName', 'staffName', 'itemName', 'titleEn', 'titleUr'];

/** What a record is called in the delete confirmation, e.g. "Shop 1 — Tenant A (July 2026)". */
export function getRecordLabel(record: Record<string, unknown>, { withPeriod = true } = {}): string {
  const name = [...NAME_FIELDS.map((field) => record[field]).filter(Boolean).slice(0, 1), record.ownerName].filter(Boolean).join(' — ');
  const period = !withPeriod
    ? ''
    : record.month && record.year ? buildPeriodLabel(Number(record.month), Number(record.year)) : record.dateKey ? formatDate(record.dateKey) : '';
  if (!name) return period;
  return period ? `${name} (${period})` : name;
}
