import { Schema } from 'mongoose';
import { createModel } from '@/server/db/model';
import { softDelete } from '@/server/db/soft-delete';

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

FitrahRecordSchema.plugin(softDelete);

export const FitrahRecord = createModel('FitrahRecord', FitrahRecordSchema);
