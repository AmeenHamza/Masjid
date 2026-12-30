import { headers } from 'next/headers';
import { connectToDatabase } from '@/server/db/connect';
import { AdminUser, type StoredAdminUser } from '@/features/auth/models/AdminUser';
import { adminLoginSchema } from '@/features/admin/validators';
import { apiError, handleErrors, json } from '@/lib/api';
import { passwordMatches } from '@/features/auth/server/password';
import { startSession } from '@/features/auth/server/session';
import { rateLimit } from '@/lib/rate-limit';

export const POST = handleErrors(async (request: Request) => {
  const headerList = await headers();
  const ip = headerList.get('x-forwarded-for') || 'unknown';
  const limit = rateLimit(`login:${ip}`, 8, 60_000);
  if (!limit.allowed) return apiError('Too many login attempts', 429);

  const body = await request.json().catch(() => null);
  const parsed = adminLoginSchema.safeParse(body);

  if (!parsed.success) {
    return apiError('Invalid login payload', 400, parsed.error.flatten());
  }

  await connectToDatabase();
  const user = await AdminUser.findOne({ email: parsed.data.email.toLowerCase() }).lean<StoredAdminUser | null>();
  // The same answer for every reason, so nobody can find out which accounts exist or are disabled.
  if (!user || user.disabled || !(await passwordMatches(parsed.data.password, user.passwordHash))) {
    return apiError('Invalid credentials', 401);
  }

  await startSession(user);
  return json({ ok: true, user: { id: user._id, email: user.email, name: user.name } });
}, 'Sign-in is not available right now. Please try again.', 503);
