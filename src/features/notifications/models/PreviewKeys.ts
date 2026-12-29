import { Schema } from 'mongoose';
import { createModel } from '@/server/db/model';

/** Only ever written to and read from the test database of a Vercel Preview. The live site takes its keys from its settings. */
const PreviewKeysSchema = new Schema(
  { _id: { type: String, default: 'vapid' }, publicKey: { type: String, required: true }, privateKey: { type: String, required: true } },
  { timestamps: true, versionKey: false }
);

export const PreviewKeys = createModel('PreviewKeys', PreviewKeysSchema);
