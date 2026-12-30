import 'server-only';
import type { ClientSession } from 'mongoose';
import { z } from 'zod';
import type { AdminActor } from '@/features/history/server/audit';
import type { RecoveryAnswer } from '@/features/recovery/recovery-answer';
import { giveKeyBack, useUpKey } from '@/features/recovery/server/recovery-key';
import { createUser, listUsers, newUserSchema, updateUser } from '@/features/users/server/user-service';

const ACTOR: AdminActor = { id: 'recovery', email: 'Admin recovery' };

const { name, email, password } = newUserSchema.shape;
const recoverySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('create'), name, email, password }),
  z.object({ action: z.literal('reset'), email, password, acceptLimited: z.boolean().optional() })
]);

/** Runs only after the key was checked. The key is used up together with the change, or not at all. */
export async function recover(body: unknown, key: string): Promise<RecoveryAnswer> {
  const parsed = recoverySchema.safeParse(body);
  if (!parsed.success) return { ok: false, problem: 'invalid' };
  const input = parsed.data;
  const accounts = (await listUsers()).map((user) => ({ id: user.id, email: user.email, accessLevel: user.accessLevel, disabled: user.disabled }));
  const account = accounts.find((user) => user.email === input.email);

  if (input.action === 'create') {
    if (account) return { ok: false, problem: 'emailTaken' };
    await withKey(key, (alongside) => createUser({ name: input.name, email: input.email, password: input.password, accessLevel: 'super', permissions: [] }, ACTOR, alongside));
    return { ok: true, email: input.email };
  }

  if (!account) return { ok: false, problem: 'unknownEmail', accounts: accounts.map(({ id: _id, ...known }) => known) };
  // A new password would help nobody here, and the key works only once.
  if (account.disabled) return { ok: false, problem: 'disabled' };
  if (account.accessLevel === 'limited' && !input.acceptLimited) return { ok: false, problem: 'limited' };
  await withKey(key, (alongside) => updateUser(account.id, { password: input.password }, ACTOR, alongside));
  return { ok: true, email: account.email };
}

async function withKey(key: string, change: (alongside: (session?: ClientSession) => Promise<void>) => Promise<unknown>) {
  let usedWithoutTransaction = false;
  try {
    await change(async (session) => {
      await useUpKey(key, session);
      usedWithoutTransaction = !session;
    });
  } catch (error) {
    if (usedWithoutTransaction) await giveKeyBack(key);
    throw error;
  }
}
