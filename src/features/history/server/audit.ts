import 'server-only';
import type { ClientSession } from 'mongoose';
import { AuditLog } from '@/features/history/models/AuditLog';

export type AdminActor = { id: string; email: string };
export type AuditAction = 'create' | 'update' | 'delete' | 'restore' | 'recalculate';
type RecordValues = Record<string, unknown>;
export type AuditEntry = { action: AuditAction; resource: string; before?: RecordValues | null; after?: RecordValues | null };

const IGNORED = new Set(['_id', 'addedBy', 'createdAt', 'updatedAt', 'rentHistory', 'deletedAt', 'deletedBy', 'deleteGroup', 'deletedOpeningBalance']);
/**
 * Kept in the records but told to nobody. monthsDue is an old setting ("Rent Due After Months") that left the
 * form long ago: every record holds the fixed 6, which reads like six unpaid months.
 */
export const RETIRED_FIELDS = ['monthsDue'];
const CREDIT_FIELDS = new Set(['previousCredit', 'creditAmount']);
const LABEL_FIELDS = ['shopName', 'title', 'donorName', 'familyName', 'studentName', 'staffName', 'itemName', 'name', 'masjidName', 'titleEn', 'titleUr'];

/** A short name for a record that an admin will recognise. */
export function describeRecord(record: RecordValues): string {
  const name = LABEL_FIELDS.map((field) => record[field]).find(Boolean);
  const day = record.dateKey instanceof Date ? record.dateKey.toISOString().slice(0, 10) : record.dateKey;
  const period = record.month && record.year ? `${record.month}/${record.year}` : day ?? record.year;
  const who = [name, record.ownerName].filter(Boolean).join(' — ');
  return [who, period].filter(Boolean).join(', ');
}

/** Mongoose documents become plain values, so both sides compare the same way. */
function toPlain(record: RecordValues | null | undefined): RecordValues {
  return record ? JSON.parse(JSON.stringify(record)) : {};
}

function listChanges(before: RecordValues, after: RecordValues) {
  const isEmpty = (value: unknown) => value === undefined || value === null || value === '';
  // Old shop records have no credit fields; getting a zero there changes nothing.
  const isNoCredit = (field: string) => CREDIT_FIELDS.has(field) && !before[field] && !after[field];
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((field) => !IGNORED.has(field) && !RETIRED_FIELDS.includes(field) && !isNoCredit(field))
    .filter((field) => !(isEmpty(before[field]) && isEmpty(after[field])) && JSON.stringify(before[field]) !== JSON.stringify(after[field]))
    .map((field) => ({ field, before: before[field] ?? null, after: after[field] ?? null }));
}

/** Saved in the same transaction as the change itself, so neither can exist without the other. */
export async function recordHistory(entries: AuditEntry[], admin: AdminActor, session?: ClientSession) {
  const lines = entries.flatMap(({ action, resource, before, after }) => {
    const record = (after ?? before) as RecordValues;
    // A delete or restore changes no value; the record itself is kept.
    const changes = action === 'delete' || action === 'restore' ? [] : listChanges(toPlain(before), toPlain(after));
    if (action === 'update' && changes.length === 0) return [];
    return [{ adminId: admin.id, adminEmail: admin.email, action, resource, recordId: String(record._id), label: describeRecord(record), changes }];
  });
  if (lines.length > 0) await AuditLog.create(lines, { session, ordered: true });
}
