import { Schema } from 'mongoose';
import { createModel } from '@/server/db/model';
import { softDelete } from '@/server/db/soft-delete';

const DonationSchema = new Schema(
  {
    donorName: { type: String, required: true },
    type: {
      type: String,
      enum: ['Friday', 'Box', 'Masjid', 'Madrasa', 'Ramadan', 'Fitrah', 'General', 'Project'],
      required: true
    },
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

DonationSchema.plugin(softDelete);
DonationSchema.index({ year: -1, month: -1 });

export const Donation = createModel('Donation', DonationSchema);
