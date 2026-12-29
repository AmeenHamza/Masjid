import { Schema } from 'mongoose';
import { createModel } from '@/server/db/model';
import { softDelete } from '@/server/db/soft-delete';

const PrayerTimesSchema = new Schema(
  {
    dateKey: { type: String, required: true, unique: true, index: true },
    fajr: { type: String, required: true },
    zohar: { type: String, required: true },
    asr: { type: String, required: true },
    // Only used while a super admin has switched Maghrib to manual; otherwise it is worked out
    // from the sun (see maghrib.ts). Not required, because the form leaves it out in that case.
    maghrib: { type: String, default: '' },
    isha: { type: String, required: true },
    juma: { type: String, required: false },
    notes: { type: String },
    addedBy: { type: Schema.Types.ObjectId, ref: 'AdminUser' }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

PrayerTimesSchema.plugin(softDelete);

export const PrayerTimes = createModel('PrayerTimes', PrayerTimesSchema);
