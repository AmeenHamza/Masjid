import { Schema } from 'mongoose';
import { createModel } from '@/server/db/model';
import { softDelete } from '@/server/db/soft-delete';

const IncomeRecordSchema = new Schema(
  {
    title: { type: String, required: true },
    source: { type: String, required: true },
    date: { type: String },
    amount: { type: Number, required: true, min: 0 },
    month: { type: Number, required: true, min: 1, max: 12 },
    year: { type: Number, required: true },
    note: { type: String },
    addedBy: { type: Schema.Types.ObjectId, ref: 'AdminUser' }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

IncomeRecordSchema.plugin(softDelete);
IncomeRecordSchema.index({ year: -1, month: -1 });

export const IncomeRecord = createModel('IncomeRecord', IncomeRecordSchema);
