import { requireSuperAdmin } from '@/features/auth/server/authorize';
import { startSession } from '@/features/auth/server/session';
import { updateUser, userChangesSchema } from '@/features/users/server/user-service';
import { apiError, handleErrors, json } from '@/lib/api';

export const PATCH = handleErrors(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const session = await requireSuperAdmin();
  const parsed = userChangesSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError('Validation failed', 400, parsed.error.flatten());

  const { user, stored, passwordChanged } = await updateUser((await params).id, parsed.data, session);
  // Changing your own password signs out your other devices, not this one.
  if (passwordChanged && user.id === session.id) await startSession(stored);
  return json({ ok: true, item: user });
});
