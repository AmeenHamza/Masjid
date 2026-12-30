import { Schema } from 'mongoose';
import { createModel } from '@/server/db/model';

/** When a job last ran and what it did, so an admin notices when nobody calls it any more. */
const JobRunSchema = new Schema(
  { _id: { type: String, required: true }, lastRunAt: { type: Date, required: true }, delivered: { type: Number, default: 0 }, failed: { type: Number, default: 0 }, removed: { type: Number, default: 0 }, lastSentAt: { type: Date } },
  { versionKey: false }
);

export const JobRun = createModel('JobRun', JobRunSchema);
