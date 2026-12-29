import { Schema } from 'mongoose';
import { createModel } from '@/server/db/model';

/** One document for each part, named after it. schemas.ts decides what `values` may hold. */
const HomeContentSchema = new Schema(
  {
    _id: { type: String, required: true },
    values: { type: Schema.Types.Mixed, default: {} }
  },
  { timestamps: true, versionKey: false }
);

export const HomeContent = createModel('HomeContent', HomeContentSchema);
