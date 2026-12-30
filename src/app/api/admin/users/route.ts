import { headers } from 'next/headers';
import { requireSuperAdmin } from '@/features/auth/server/authorize';
import { createUser, listUsers, newUserSchema } from '@/features/users/server/user-service';
import { apiError, handleErrors, json } from '@/lib/api';
import { rateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

export const GET = handleErrors(async () => {
  await requireSuperAdmin();
  return json({ ok: true, items: await listUsers() });
});

export const POST = handleErrors(async (request: Request) => {
  const ip = (await headers()).get('x-forwarded-for') || 'unknown';
  if (!rateLimit(`user-post:${ip}`, 30, 60_000).allowed) return apiError('Rate limit exceeded', 429);
  const session = await requireSuperAdmin();
  const parsed = newUserSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError('Validation failed', 400, parsed.error.flatten());
  return json({ ok: true, item: await createUser(parsed.data, session) }, { status: 201 });
});
