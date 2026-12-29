import { Schema } from 'mongoose';
import { UNMARKED_RULES } from '@/features/site-options/options';
import { createModel } from '@/server/db/model';

/** One document with choices only a super admin makes. While there is none, everything works as it did before. */
const SiteOptionsSchema = new Schema(
  {
    _id: { type: String, default: 'site' },
    unmarkedAttendance: { type: String, enum: UNMARKED_RULES },
    maghribMode: { type: String, enum: ['automatic', 'manual'] },
    /** Both absent until somebody enters the place of the masjid. */
    latitude: { type: Number },
    longitude: { type: Number },
    maghribMinutes: { type: Number }
  },
  { timestamps: true, versionKey: false }
);

export const SiteOptions = createModel('SiteOptions', SiteOptionsSchema);
