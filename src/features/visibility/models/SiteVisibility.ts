import { Schema } from 'mongoose';
import { createModel } from '@/server/db/model';

/** One document. While there is none, everything is shown, as before this setting existed. */
const SiteVisibilitySchema = new Schema(
  {
    _id: { type: String, default: 'site' },
    hidden: { type: [String], default: [] },
    /** Absent until somebody changes the order of the Home page. */
    homeOrder: { type: [String], default: undefined }
  },
  { timestamps: true, versionKey: false }
);

export const SiteVisibility = createModel('SiteVisibility', SiteVisibilitySchema);
