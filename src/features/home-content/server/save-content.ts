import 'server-only';
import { requirePermission, requireSuperAdmin } from '@/features/auth/server/authorize';
import type { Action } from '@/features/auth/permissions';
import { recordHistory, type AdminActor } from '@/features/history/server/audit';
import { HomeContent } from '@/features/home-content/models/HomeContent';
import { DONATE_PART, type ContentPart, type ContentValues } from '@/features/home-content/parts';
import { revalidatePublicData } from '@/features/public-site/server/revalidate-public';
import { connectToDatabase, withTransaction } from '@/server/db/connect';

type Stored = { values?: ContentValues } | null;

/** Where donations go is for super admins only; no permission can grant it. */
export const requireContentAccess = (part: ContentPart, action: Extract<Action, 'view' | 'edit'>) =>
  (part === DONATE_PART ? requireSuperAdmin() : requirePermission('home-content', action));

export async function readContent(part: ContentPart): Promise<ContentValues> {
  await connectToDatabase();
  return (await HomeContent.findById(part).lean<Stored>())?.values ?? {};
}

/** Saves one part, and in the same transaction a line in the change history with every old and new value. */
export async function saveContent(part: ContentPart, values: ContentValues, admin: AdminActor) {
  await connectToDatabase();
  await withTransaction(async (session) => {
    const before = await HomeContent.findById(part).session(session ?? null).lean<Stored>();
    await HomeContent.findByIdAndUpdate(part, { values }, { upsert: true, session });
    const resource = part === DONATE_PART ? 'donate-accounts' : 'home-content';
    await recordHistory([{ action: before ? 'update' : 'create', resource, before: before && { _id: part, ...before.values }, after: { _id: part, ...values } }], admin, session);
  });
  revalidatePublicData('home-content');
}
