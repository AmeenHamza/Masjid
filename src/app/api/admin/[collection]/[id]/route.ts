import { isValidObjectId } from 'mongoose';
import { connectToDatabase } from '@/server/db/connect';
import { apiError, json } from '@/lib/api';
import { getServerSession } from '@/features/auth/server/session';
import { resourceMap } from '@/features/admin/server/resource-map';
import { normalizePrayerTimes, updatePrayerTimes } from '@/features/prayer-times/server/prayer-times-service';
import { RentError, updateRentMonth } from '@/features/shops/server/rent-service';
import { revalidatePublicData } from '@/features/public-site/server/revalidate-public';

type Params = { params: Promise<{ collection: string; id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const { collection, id } = await params;
  const resource = resourceMap[collection as keyof typeof resourceMap];
  if (!resource) return apiError('Unknown collection', 404);

  const session = await getServerSession();
  if (!session) return apiError('Unauthorized', 401);

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return apiError('Invalid request body', 400);

  if (collection === 'prayer-times') {
    const normalized = normalizePrayerTimes(body as Record<string, unknown>, { partial: true });
    if (!normalized.ok) return apiError(normalized.message, 400);
  }

  const parsed = resource.schema.partial().safeParse(body);
  if (!parsed.success) return apiError('Validation failed', 400, parsed.error.flatten());

  if (!isValidObjectId(id)) return apiError('Record not found', 404);

  await connectToDatabase();

  try {
    if (collection === 'shop-records') {
      const { item, recalculated, notices } = await updateRentMonth(id, parsed.data, session.id);
      revalidatePublicData(collection);
      return json({ ok: true, item, recalculated, notices });
    }

    const updated = collection === 'prayer-times'
      ? await updatePrayerTimes(id, parsed.data, session.id)
      : await resource.model.findByIdAndUpdate(id, { ...parsed.data, addedBy: session.id }, { new: true });
    if (!updated) return apiError('Record not found', 404);

    revalidatePublicData(collection);
    return json({ ok: true, item: updated });
  } catch (error) {
    if (error instanceof RentError) return apiError(error.message, error.status);
    if ((error as { code?: number }).code === 11000) return apiError('Another record already uses this date or name.', 409);
    return apiError(error instanceof Error ? error.message : 'Unable to update record', 400);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const { collection, id } = await params;
  const resource = resourceMap[collection as keyof typeof resourceMap];
  if (!resource) return apiError('Unknown collection', 404);

  const session = await getServerSession();
  if (!session) return apiError('Unauthorized', 401);

  await connectToDatabase();
  await resource.model.findByIdAndDelete(id);
  revalidatePublicData(collection);
  return json({ ok: true });
}
