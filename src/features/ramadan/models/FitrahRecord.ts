import { Schema } from 'mongoose';
import { createModel, auditedFields } from '@/server/db/model';

const FitrahRecordSchema = new Schema(
  {
    familyName: { type: String, required: true },
    type: { type: String, enum: ['Fitrah', 'Zakat'], default: 'Fitrah' },
    membersCount: { type: Number, required: true, min: 1 },
    amount: { type: Number, required: true, min: 0 },
    year: { type: Number, required: true },
    note: { type: String },
    addedBy: { type: Schema.Types.ObjectId, ref: 'AdminUser' }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

export const FitrahRecord = createModel('FitrahRecord', FitrahRecordSchema);
