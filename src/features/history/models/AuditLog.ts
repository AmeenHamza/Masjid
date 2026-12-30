import { Schema } from 'mongoose';
import { createModel } from '@/server/db/model';

/** One line of the change history. Only ever added to, never edited or removed. */
const AuditLogSchema = new Schema(
  {
    at: { type: Date, required: true, default: Date.now, index: true },
    adminId: { type: String, required: true },
    adminEmail: { type: String, required: true },
    action: { type: String, enum: ['create', 'update', 'delete', 'restore', 'recalculate'], required: true },
    resource: { type: String, required: true },
    recordId: { type: String, required: true },
    /** What the record was called at the time, e.g. "Shop 1 — Tenant A, 7/2026". */
    label: { type: String, default: '' },
    changes: { type: [{ _id: false, field: String, before: Schema.Types.Mixed, after: Schema.Types.Mixed }], default: [] }
  },
  { versionKey: false }
);

AuditLogSchema.index({ resource: 1, at: -1 });

export const AuditLog = createModel('AuditLog', AuditLogSchema);
