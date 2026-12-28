import { Schema } from 'mongoose';
import { createModel } from '@/server/db/model';
import { softDelete } from '@/server/db/soft-delete';

const ExpenseRecordSchema = new Schema(
  {
    title: { type: String, required: true },
    category: { type: String, required: true },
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

ExpenseRecordSchema.plugin(softDelete);

export const ExpenseRecord = createModel('ExpenseRecord', ExpenseRecordSchema);
