import { cache } from 'react';
import { cookies } from 'next/headers';
import { AdminUser, type StoredAdminUser } from '@/features/auth/models/AdminUser';
import { signAuthToken, verifyAuthToken } from '@/features/auth/server/jwt';
import type { Access } from '@/features/auth/permissions';
import { connectToDatabase } from '@/server/db/connect';

const TOKEN_COOKIE = 'jm_auth';
const SESSION_SECONDS = 60 * 60 * 24 * 7;

export type AdminSession = Access & { id: string; email: string; name: string };

export function authCookieName() {
  return TOKEN_COOKIE;
}

async function readToken() {
  const token = (await cookies()).get(TOKEN_COOKIE)?.value;
  if (!token) return null;
  try {
    return await verifyAuthToken(token);
  } catch {
    return null;
  }
}

/**
 * The signed-in user, or null. The account is read every time, so a disabled
 * user or a changed permission takes effect with the next click.
 * Throws if the database cannot be reached.
 */
export const getServerSession = cache(async (): Promise<AdminSession | null> => {
  const token = await readToken();
  if (!token) return null;

  await connectToDatabase();
  const user = await AdminUser.findById(token.id).lean<StoredAdminUser | null>();
  if (!user || user.disabled || (token.version ?? 0) !== (user.sessionVersion ?? 0)) return null;

  const isSuper = user.accessLevel !== 'limited';
  return { id: user._id.toString(), email: user.email, name: user.name, isSuper, permissions: isSuper ? [] : user.permissions ?? [] };
});

export async function startSession(user: StoredAdminUser) {
  const token = await signAuthToken({
    id: user._id.toString(),
    email: user.email,
    role: user.accessLevel === 'limited' ? 'limited' : 'admin',
    version: user.sessionVersion ?? 0
  });
  (await cookies()).set(TOKEN_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_SECONDS
  });
}
