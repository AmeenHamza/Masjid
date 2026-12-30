import 'server-only';
import { isObjectIdOrHexString, isValidObjectId, type ClientSession } from 'mongoose';
import { z } from 'zod';
import { ACTIVE_SUPER_ADMIN, AdminUser, type StoredAdminUser } from '@/features/auth/models/AdminUser';
import { cleanPermissions } from '@/features/auth/permissions';
import { hashPassword, markHash } from '@/features/auth/server/password';
import { recordHistory, type AdminActor } from '@/features/history/server/audit';
import { withTransaction } from '@/server/db/connect';
import { RequestError } from '@/server/request-error';

export const newPasswordSchema = z.string().min(12).max(72);
const fields = {
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email(),
  accessLevel: z.enum(['super', 'limited']),
  permissions: z.array(z.string()).max(200).transform(cleanPermissions)
};
export const newUserSchema = z.object({ ...fields, password: newPasswordSchema });
export const userChangesSchema = z.object({ ...fields, disabled: z.boolean(), password: newPasswordSchema }).partial();

export type PublicUser = {
  id: string;
  name: string;
  email: string;
  accessLevel: 'super' | 'limited';
  permissions: string[];
  disabled: boolean;
};

/** Never includes the password hash. */
function toPublicUser(user: StoredAdminUser): PublicUser {
  const accessLevel = user.accessLevel ?? 'super';
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    accessLevel,
    permissions: accessLevel === 'super' ? [] : [...(user.permissions ?? [])],
    disabled: Boolean(user.disabled)
  };
}

const toHistory = ({ id, permissions, ...user }: PublicUser) => ({ _id: id, ...user, permissions: permissions.join(', ') });

export async function listUsers() {
  const users = await AdminUser.find().sort({ createdAt: 1 }).lean<StoredAdminUser[]>();
  return users.map(toPublicUser);
}

async function assertEmailFree(email: string, exceptId: string | null, session?: ClientSession) {
  const taken = await AdminUser.exists({ email, ...(exceptId ? { _id: { $ne: exceptId } } : {}) }).session(session ?? null);
  if (taken) throw new RequestError('Another user already has this email address.', 409);
}

/** Something that must be saved together with the account, or not at all. */
type Alongside = (session?: ClientSession) => Promise<void>;

export async function createUser({ password: newPassword, ...input }: z.infer<typeof newUserSchema>, admin: AdminActor, alongside?: Alongside) {
  const passwordHash = await hashPassword(newPassword, input);
  return await withTransaction(async (session) => {
    await alongside?.(session);
    await assertEmailFree(input.email, null, session);
    const [created] = await AdminUser.create(
      [{ ...input, permissions: input.accessLevel === 'limited' ? input.permissions : [], passwordHash, role: 'admin', addedBy: isObjectIdOrHexString(admin.id) ? admin.id : undefined }],
      { session }
    );
    const user = toPublicUser(created.toObject() as unknown as StoredAdminUser);
    await recordHistory([{ action: 'create', resource: 'admin-users', after: toHistory(user) }], admin, session);
    return user;
  });
}

/**
 * Keeps at least one super admin who can sign in. Writing to all of them makes
 * two such changes at the same moment conflict, so both cannot succeed.
 */
async function assertSuperAdminRemains(changedId: string, session?: ClientSession) {
  await AdminUser.updateMany(ACTIVE_SUPER_ADMIN, { $currentDate: { updatedAt: true } }, { session, timestamps: false });
  const others = await AdminUser.countDocuments({ ...ACTIVE_SUPER_ADMIN, _id: { $ne: changedId } }).session(session ?? null);
  if (others === 0) throw new RequestError('This is the last super admin. Make another user a super admin first.', 409);
}

/** Returns the stored account, so the caller can renew the session of someone who changed their own password. */
export async function updateUser(id: string, changes: z.infer<typeof userChangesSchema>, admin: AdminActor, alongside?: Alongside) {
  if (!isValidObjectId(id)) throw new RequestError('User not found', 404);
  const newHash = changes.password ? await hashPassword(changes.password) : null;

  return await withTransaction(async (session) => {
    await alongside?.(session);
    const before = await AdminUser.findById(id).session(session ?? null).lean<StoredAdminUser | null>();
    if (!before) throw new RequestError('User not found', 404);

    const old = toPublicUser(before);
    const next = {
      name: changes.name ?? old.name,
      email: changes.email ?? old.email,
      accessLevel: changes.accessLevel ?? old.accessLevel,
      disabled: changes.disabled ?? old.disabled,
      permissions: changes.permissions ?? old.permissions
    };
    if (next.accessLevel === 'super') next.permissions = [];

    const losesControl = next.disabled || next.accessLevel === 'limited';
    if (id === admin.id && losesControl) throw new RequestError('You cannot disable yourself or limit your own access. Ask another super admin.', 409);
    if (losesControl && !old.disabled && old.accessLevel === 'super') await assertSuperAdminRemains(id, session);
    if (next.email !== old.email) await assertEmailFree(next.email, id, session);

    const saved = await AdminUser.findByIdAndUpdate(
      id,
      {
        ...next,
        passwordHash: markHash(newHash ?? before.passwordHash, next),
        // Signs the user out everywhere: always after a new password, and for good when disabled.
        sessionVersion: (before.sessionVersion ?? 0) + (newHash || (next.disabled && !old.disabled) ? 1 : 0)
      },
      { new: true, session }
    ).lean<StoredAdminUser | null>();
    if (!saved) throw new RequestError('User not found', 404);

    await recordHistory([{
      action: 'update',
      resource: 'admin-users',
      before: toHistory(old),
      after: { ...toHistory(toPublicUser(saved)), ...(newHash ? { password: '••••••' } : {}) }
    }], admin, session);
    return { user: toPublicUser(saved), stored: saved, passwordChanged: Boolean(newHash) };
  });
}
