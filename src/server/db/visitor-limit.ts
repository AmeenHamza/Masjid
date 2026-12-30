import { createHash } from 'node:crypto';
import { Schema } from 'mongoose';
import { connectToDatabase } from '@/server/db/connect';
import { createModel } from '@/server/db/model';

/** One line for each visitor and period; MongoDB removes it afterwards. */
const VisitorLimitSchema = new Schema({ _id: { type: String, required: true }, count: { type: Number, default: 0 }, expiresAt: { type: Date, required: true } }, { versionKey: false });
VisitorLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const VisitorLimit = createModel('VisitorLimit', VisitorLimitSchema);

/** Counts in the database, because the host runs many servers that each remember only their own visitors. The address itself is not stored. */
export async function countTry(name: string, address: string, limit: number, seconds: number, now = Date.now()) {
  await connectToDatabase();
  const period = Math.floor(now / 1000 / seconds);
  const who = createHash('sha256').update(`${process.env.JWT_SECRET ?? ''}|${address}`).digest('base64url').slice(0, 22);
  const _id = `${name}:${period}:${who}`;
  const { count } = await VisitorLimit.findOneAndUpdate(
    { _id },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((period + 1) * seconds * 1000) } },
    { upsert: true, new: true }
  ).lean<{ count: number }>() ?? { count: 1 };
  /** For limits that only count wrong tries. */
  const giveBack = async () => { await VisitorLimit.updateOne({ _id }, { $inc: { count: -1 } }); };
  return { allowed: count <= limit, giveBack };
}

export async function isWithinLimit(...limit: Parameters<typeof countTry>) {
  return (await countTry(...limit)).allowed;
}
