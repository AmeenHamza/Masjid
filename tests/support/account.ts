import type { AdminUser as AdminUserModel, StoredAdminUser } from '../../src/features/auth/models/AdminUser';
import { signAuthToken } from '../../src/features/auth/server/jwt';

/** The way accounts were stored before access levels existed, written past Mongoose. */
export const OLD_ADMIN = { id: '507f1f77bcf86cd799439011', email: 'admin@example.test' };

/** Creates the account if it is missing and returns a session token for it. */
export async function signInOldAdmin(AdminUser: typeof AdminUserModel) {
  const { default: mongoose } = await import('mongoose');
  const _id = new mongoose.Types.ObjectId(OLD_ADMIN.id);
  await AdminUser.collection.updateOne({ _id }, { $setOnInsert: { name: 'Old Admin', email: OLD_ADMIN.email, passwordHash: 'x', role: 'admin' } }, { upsert: true });
  return await signAuthToken({ ...OLD_ADMIN, role: 'admin' });
}

export const tokenFor = (user: Pick<StoredAdminUser, '_id' | 'email' | 'accessLevel' | 'sessionVersion'>) =>
  signAuthToken({ id: user._id.toString(), email: user.email, role: user.accessLevel === 'limited' ? 'limited' : 'admin', version: user.sessionVersion ?? 0 });
