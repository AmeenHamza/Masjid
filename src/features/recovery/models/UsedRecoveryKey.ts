import { Schema } from 'mongoose';
import { createModel } from '@/server/db/model';

/** Recovery keys that have done their work. The _id is a hash of the key: it cannot be turned back, and exists only once. */
const UsedRecoveryKeySchema = new Schema({ _id: { type: String, required: true }, usedAt: { type: Date, required: true } }, { versionKey: false });

export const UsedRecoveryKey = createModel('UsedRecoveryKey', UsedRecoveryKeySchema);
