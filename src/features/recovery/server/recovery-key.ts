import 'server-only';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { ClientSession } from 'mongoose';
import { UsedRecoveryKey } from '@/features/recovery/models/UsedRecoveryKey';
import { countTry } from '@/server/db/visitor-limit';

const HOUR = 3_600;
const TRIES_PER_ADDRESS = 5;
const TRIES_OVERALL = 20;

/** The key is long and random, so a plain hash cannot be guessed back. */
const hash = (key: string) => createHash('sha256').update(`admin-recovery:${key}`).digest();
const idOf = (key: string) => hash(key).toString('hex');

/** Thrown when another request used the key a moment earlier. */
export class KeyAlreadyUsedError extends Error {}

/**
 * Every try is counted before the key is looked at, so many tries at the same
 * moment cannot slip through. A right key gets its try back. An address that
 * is over its own limit does not use up the tries of everybody else.
 */
export async function checkRecoveryKey(typed: string, key: string, address: string): Promise<'ok' | 'refused' | 'tooMany'> {
  const own = await countTry('recovery', address, TRIES_PER_ADDRESS, HOUR);
  if (!own.allowed) return 'tooMany';
  const overall = await countTry('recovery-all', 'everyone', TRIES_OVERALL, HOUR);
  if (!overall.allowed) return 'tooMany';

  // Hashes have the same length, and both checks always run, so the time taken tells nothing.
  const isRight = timingSafeEqual(hash(typed), hash(key));
  const isUsed = Boolean(await UsedRecoveryKey.exists({ _id: idOf(key) }));
  if (!isRight || isUsed) return 'refused';

  await Promise.all([own.giveBack(), overall.giveBack()]);
  return 'ok';
}

/** Saved in the same transaction as the change: if the change fails, the key stays unused. */
export async function useUpKey(key: string, session?: ClientSession) {
  try {
    await UsedRecoveryKey.create([{ _id: idOf(key), usedAt: new Date() }], { session });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new KeyAlreadyUsedError();
    throw error;
  }
}

/** Only for a MongoDB without transactions, where a failed change does not undo the line above. */
export async function giveKeyBack(key: string) {
  await UsedRecoveryKey.deleteOne({ _id: idOf(key) });
}
