import { Schema } from 'mongoose';
import { createModel, auditedFields } from '@/server/db/model';

const RamadanDonationSchema = new Schema(
  {
    donorName: { type: String, required: true },
    date: { type: String },
    amount: { type: Number, required: true, min: 0 },
    month: { type: Number, required: true },
    year: { type: Number, required: true },
    note: { type: String },
    addedBy: { type: Schema.Types.ObjectId, ref: 'AdminUser' }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

export const RamadanDonation = createModel('RamadanDonation', RamadanDonationSchema);
