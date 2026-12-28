import { z } from 'zod';
import { apiError, handleErrors, json } from '@/lib/api';
import { can } from '@/features/auth/permissions';
import { assertAllowed, requireSession } from '@/features/auth/server/authorize';
import { changePrayerTimes } from '@/features/notifications/server/automatic';
import { listDeleted, restoreRecords } from '@/features/admin/server/record-service';
import { resourceMap, type ResourceKey } from '@/features/admin/server/resource-map';
import { revalidatePublicData } from '@/features/public-site/server/revalidate-public';

export const dynamic = 'force-dynamic';

const restoreSchema = z.object({
  resource: z.string().refine((value) => Object.hasOwn(resourceMap, value)),
  group: z.string().regex(/^[a-f0-9]{24}$/)
});

export const GET = handleErrors(async () => {
  const session = await requireSession();
  const sections = (Object.keys(resourceMap) as ResourceKey[]).filter((section) => can(session, section, 'restore'));
  return json({ ok: true, items: await listDeleted(sections) });
}, 'Database query failed', 503);

/** Restores one entry of the list above. */
export const POST = handleErrors(async (request: Request) => {
  const session = await requireSession();

  const parsed = restoreSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError('Validation failed', 400);

  const resource = parsed.data.resource as ResourceKey;
  assertAllowed(session, resource, 'restore');
  const result = await (resource === 'prayer-times'
    ? changePrayerTimes(session, () => restoreRecords(resource, parsed.data.group, session))
    : restoreRecords(resource, parsed.data.group, session));
  revalidatePublicData(resource);
  return json({ ok: true, ...result });
}, 'Unable to restore record');
