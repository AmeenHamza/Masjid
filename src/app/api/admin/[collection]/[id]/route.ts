import { isValidObjectId } from 'mongoose';
import { connectToDatabase } from '@/server/db/connect';
import { apiError, handleErrors, json } from '@/lib/api';
import { requirePermission } from '@/features/auth/server/authorize';
import { resourceMap, type ResourceKey } from '@/features/admin/server/resource-map';
import { deleteRecords, updateRecord } from '@/features/admin/server/record-service';
import { RequestError } from '@/server/request-error';
import { normalizePrayerTimes, updatePrayerTimes } from '@/features/prayer-times/server/prayer-times-service';
import type { StoredAnnouncement } from '@/features/announcements/announcement';
import { checkAnnouncement } from '@/features/announcements/server/check-announcement';
import { changePrayerTimes, notifyAnnouncement } from '@/features/notifications/server/automatic';
import { readSiteOptions } from '@/features/site-options/server/site-options';
import { updateRentMonth } from '@/features/shops/server/rent-service';
import { revalidatePublicData } from '@/features/public-site/server/revalidate-public';
import { StaffRecord } from '@/features/staff/models/StaffRecord';
import { clearComingMarks } from '@/features/staff/server/coming-prayers';

type Params = { params: Promise<{ collection: string; id: string }> };

/** Validation fills in default values; an edit must only change what was sent. */
function sentFields(data: Record<string, unknown>, body: object) {
  return Object.fromEntries(Object.entries(data).filter(([key]) => Object.hasOwn(body, key)));
}

export const PATCH = handleErrors(async (request: Request, { params }: Params) => {
  const { collection, id } = await params;
  const resource = resourceMap[collection as keyof typeof resourceMap];
  if (!resource) return apiError('Unknown collection', 404);

  const session = await requirePermission(collection as ResourceKey, 'edit');

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return apiError('Invalid request body', 400);

  if (collection === 'prayer-times') {
    const normalized = normalizePrayerTimes(body as Record<string, unknown>, (await readSiteOptions()).maghrib, { partial: true });
    if (!normalized.ok) return apiError(normalized.message, 400);
  }

  const parsed = resource.schema.partial().safeParse(body);
  if (!parsed.success) return apiError('Validation failed', 400, parsed.error.flatten());

  if (!isValidObjectId(id)) return apiError('Record not found', 404);
  const problem = collection === 'announcements' ? await checkAnnouncement(sentFields(parsed.data, body), id) : null;
  if (problem) return problem;

  await connectToDatabase();

  const prepare = async (changes: Record<string, unknown>) => {
    if (collection !== 'staff-records') return changes;
    const day = changes.dateKey ?? (await StaffRecord.findById(id).select('dateKey').lean<{ dateKey: Date } | null>())?.dateKey;
    return await clearComingMarks(changes, day);
  };

  try {
    if (collection === 'shop-records') {
      const { item, recalculated, notices } = await updateRentMonth(id, parsed.data, session);
      revalidatePublicData(collection);
      return json({ ok: true, item, recalculated, notices });
    }

    const updated = collection === 'prayer-times'
      ? await changePrayerTimes(session, () => updatePrayerTimes(id, parsed.data, session))
      : await updateRecord(collection as ResourceKey, id, await prepare(sentFields(parsed.data, body)), session);
    if (!updated) return apiError('Record not found', 404);

    revalidatePublicData(collection);
    if (collection === 'announcements') notifyAnnouncement(updated as unknown as StoredAnnouncement, session);
    return json({ ok: true, item: updated });
  } catch (error) {
    if (error instanceof RequestError) return apiError(error.message, error.status);
    if ((error as { code?: number }).code === 11000) return apiError('Another record already uses this date or name.', 409);
    return apiError(error instanceof Error ? error.message : 'Unable to update record', 400);
  }
});

export const DELETE = handleErrors(async (request: Request, { params }: Params) => {
  const { collection, id } = await params;
  const resource = resourceMap[collection as keyof typeof resourceMap];
  if (!resource) return apiError('Unknown collection', 404);

  const session = await requirePermission(collection as ResourceKey, 'delete');

  if (!isValidObjectId(id)) return apiError('Record not found', 404);

  try {
    await connectToDatabase();
    const wholeAccount = new URL(request.url).searchParams.get('scope') === 'account';
    const result = await (collection === 'prayer-times'
      ? changePrayerTimes(session, () => deleteRecords(collection, id, wholeAccount, session))
      : deleteRecords(collection as ResourceKey, id, wholeAccount, session));
    revalidatePublicData(collection);
    return json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof RequestError) return apiError(error.message, error.status);
    console.error('[admin] delete failed:', error);
    return apiError('Unable to delete record', 500);
  }
});
