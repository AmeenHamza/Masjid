import 'server-only';
import { can, type Action, type Section } from '@/features/auth/permissions';
import { getServerSession, type AdminSession } from '@/features/auth/server/session';
import { RequestError } from '@/server/request-error';

/** The signed-in user. Throws 401, or 503 when the database cannot be reached. */
export async function requireSession(): Promise<AdminSession> {
  let session: AdminSession | null;
  try {
    session = await getServerSession();
  } catch {
    throw new RequestError('Database connection unavailable', 503);
  }
  if (!session) throw new RequestError('Unauthorized', 401);
  return session;
}

/** Throws unless the user may do at least one of the actions. */
export function assertAllowed(session: AdminSession, section: Section, ...actions: Action[]) {
  if (!actions.some((action) => can(session, section, action))) {
    throw new RequestError('You do not have permission to do this.', 403);
  }
}

export async function requirePermission(section: Section, ...actions: Action[]) {
  const session = await requireSession();
  assertAllowed(session, section, ...actions);
  return session;
}

/** Users and what visitors can see are for super admins only; no permission can grant them. */
export async function requireSuperAdmin() {
  const session = await requireSession();
  if (!session.isSuper) throw new RequestError('Only a super admin can do this.', 403);
  return session;
}
