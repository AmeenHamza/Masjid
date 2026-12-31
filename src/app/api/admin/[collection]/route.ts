import { parseReceiptNumber } from '@/features/shops/receipt-number';
import { findShopRecordsByReceipt } from '@/features/shops/server/receipt-search';
import { headers } from 'next/headers';
import { connectToDatabase } from '@/server/db/connect';
import { apiError, handleErrors, json } from '@/lib/api';
import { assertAllowed, requirePermission } from '@/features/auth/server/authorize';
import { resourceMap, type ResourceKey } from '@/features/admin/server/resource-map';
import { createRecord, updateRecord } from '@/features/admin/server/record-service';
import { RequestError } from '@/server/request-error';
import { rateLimit } from '@/lib/rate-limit';
import { ACTIVE_FIRST, normalizePrayerTimes, savePrayerTimes } from '@/features/prayer-times/server/prayer-times-service';
import { changePrayerTimes, notifyAnnouncement, notifyNewProject } from '@/features/notifications/server/automatic';
import type { StoredAnnouncement } from '@/features/announcements/announcement';
import { checkAnnouncement } from '@/features/announcements/server/check-announcement';
import { readSiteOptions } from '@/features/site-options/server/site-options';
import { saveRentMonth } from '@/features/shops/server/rent-service';
import { getPeriodOf, getTodayKey } from '@/lib/calculations';
import { revalidatePublicData } from '@/features/public-site/server/revalidate-public';
import { clearComingMarks } from '@/features/staff/server/coming-prayers';

type Params = { params: Promise<{ collection: string }> };

function normalizeShopRecordBody(body: Record<string, unknown>) {
  const date = String(body.date ?? body.buyDate ?? '').trim() || getTodayKey();
  const period = getPeriodOf(date);
  if (!period) {
    return { ok: false as const, message: 'Invalid shop date. Use a valid date.' };
  }

  body.date = date;
  if (body.buyDate == null || String(body.buyDate).trim() === '') {
    body.buyDate = date;
  }
  if (body.month == null || body.year == null) {
    body.month = period.month;
    body.year = period.year;
  }

  return { ok: true as const };
}

function deriveFallbackDate(record: Record<string, unknown>) {
  const rawDate = String(record.date ?? '').trim();
  if (rawDate) {
    return record;
  }

  const month = Number(record.month ?? 0);
  const year = Number(record.year ?? 0);
  if (!Number.isFinite(month) || !Number.isFinite(year) || month < 1 || month > 12) {
    return record;
  }

  return {
    ...record,
    date: `${year}-${String(month).padStart(2, '0')}-01`
  };
}

async function ensureDatabaseReady() {
  try {
    await connectToDatabase();
    return true;
  } catch {
    return false;
  }
}

export const GET = handleErrors(async (_request: Request, { params }: Params) => {
  const { collection } = await params;
  const resource = resourceMap[collection as keyof typeof resourceMap];

  if (!resource) return apiError('Unknown collection', 404);

  await requirePermission(collection as ResourceKey, 'view');

  if (!(await ensureDatabaseReady())) {
    return apiError('Database connection unavailable', 503);
  }

  try {
    if (collection === 'shop-records') {
      const url = new URL(_request.url);
      const serialQuery = url.searchParams.get('serial');
      if (serialQuery !== null) {
        const searched = parseReceiptNumber(serialQuery);
        if (!searched) return apiError('Please enter a Receipt No.', 400);
        return json({ ok: true, ...(await findShopRecordsByReceipt(searched)) });
      }
    }

    const items = await (collection === 'shop-records'
      ? resource.model.find().sort({ year: -1, month: -1, date: -1, createdAt: -1 }).lean()
      : collection === 'prayer-times'
        ? resource.model.find().sort(ACTIVE_FIRST).lean()
        : resource.model.find().sort({ createdAt: -1 }).lean());

    const hydratedItems = collection === 'expense-records'
      ? (items as Array<Record<string, unknown>>).map((item) => deriveFallbackDate(item))
      : items;

    return json({ ok: true, items: hydratedItems });
  } catch {
    return apiError('Database query failed', 503);
  }
});

export const POST = handleErrors(async (request: Request, { params }: Params) => {
  const headerList = await headers();
  const ip = headerList.get('x-forwarded-for') || 'unknown';
  const limit = rateLimit(`admin-post:${ip}`, 60, 60_000);
  if (!limit.allowed) return apiError('Rate limit exceeded', 429);

  const { collection } = await params;
  const resource = resourceMap[collection as keyof typeof resourceMap];
  if (!resource) return apiError('Unknown collection', 404);

  // Saving a day or month that is already recorded corrects it, which needs "edit" and not "add".
  const session = await requirePermission(collection as ResourceKey, 'add', 'edit');
  const check = (exists: boolean) => assertAllowed(session, collection as ResourceKey, exists ? 'edit' : 'add');

  if (!(await ensureDatabaseReady())) {
    return apiError('Database connection unavailable', 503);
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return apiError('Invalid request body', 400);
  }

  if (collection === 'staff-records') {
    const candidate = body as Record<string, unknown>;
    const rawDateKey = candidate.dateKey;
    if (rawDateKey == null || String(rawDateKey).trim() === '') {
      candidate.dateKey = getTodayKey();
    }
  }

  if (collection === 'prayer-times') {
    const normalized = normalizePrayerTimes(body as Record<string, unknown>, (await readSiteOptions()).maghrib);
    if (!normalized.ok) {
      return apiError(normalized.message, 400);
    }
  }

  if (collection === 'income-records' || collection === 'expense-records') {
    const candidate = body as Record<string, unknown>;
    if (candidate.date == null || String(candidate.date).trim() === '') {
      candidate.date = getTodayKey();
    }
  }

  if (collection === 'shop-records') {
    const normalized = normalizeShopRecordBody(body as Record<string, unknown>);
    if (!normalized.ok) {
      return apiError(normalized.message, 400);
    }
  }

  const parsed = resource.schema.safeParse(body);

  if (!parsed.success) {
    return apiError('Validation failed', 400, parsed.error.flatten());
  }

  const problem = collection === 'announcements' ? await checkAnnouncement(parsed.data) : null;
  if (problem) return problem;

  await connectToDatabase();

  let existingStaffRecordId: unknown = null;

  if (collection === 'staff-records') {
    const input = parsed.data as { staffName: string; role: string; dateKey: Date };
    // dateKey is always stored as UTC midnight for the submitted calendar
    // day (z.coerce.date() on a date-only "YYYY-MM-DD" string). The window
    // must be computed with UTC methods, not setHours(), which operates in
    // the server process's local timezone and can shift the window onto
    // the wrong day depending on where the server happens to be hosted.
    const currentDate = new Date(input.dateKey);
    const startOfDay = new Date(currentDate);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const endOfDay = new Date(currentDate);
    endOfDay.setUTCHours(23, 59, 59, 999);

    // Same staff + role + day already has a record: instead of blocking the
    // save, remember its id so we update that existing record below rather
    // than creating a duplicate. This lets a previously-saved day's
    // attendance be edited simply by saving again for that date. Name match
    // is case-insensitive so "Imam Ali" and "imam ali" are treated as the
    // same person, matching how the staff-list dropdown already dedups.
    const escapedName = input.staffName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const duplicate = await resource.model.findOne({
      staffName: { $regex: `^${escapedName}$`, $options: 'i' },
      role: input.role,
      dateKey: { $gte: startOfDay, $lte: endOfDay }
    }).lean() as Record<string, unknown> | null;

    if (duplicate?._id) {
      existingStaffRecordId = duplicate._id;
    }
  }

  try {
    if (collection === 'prayer-times') {
      const { item, created } = await changePrayerTimes(session, () => savePrayerTimes(parsed.data, session, check));
      revalidatePublicData(collection);
      return json({ ok: true, item }, { status: created ? 201 : 200 });
    }

    if (collection === 'shop-records') {
      const { created, ...result } = await saveRentMonth(parsed.data, session, check);
      revalidatePublicData(collection);
      return json({ ok: true, ...result }, { status: created ? 201 : 200 });
    }

    check(Boolean(existingStaffRecordId));
    const data = collection === 'staff-records' ? await clearComingMarks(parsed.data, (parsed.data as { dateKey: Date }).dateKey) : parsed.data;
    if (collection === 'staff-records' && existingStaffRecordId) {
      const updated = await updateRecord(collection, String(existingStaffRecordId), data, session);

      if (!updated) {
        return apiError('Unable to update attendance record', 400);
      }

      revalidatePublicData(collection);
      return json({ ok: true, item: updated });
    }

    const created = await createRecord(collection as ResourceKey, data, session);

    revalidatePublicData(collection);
    if (collection === 'announcements') notifyAnnouncement(created as unknown as StoredAnnouncement, session);
    if (collection === 'projects') notifyNewProject(created as unknown as { _id: unknown; title: string }, session);
    return json({ ok: true, item: created }, { status: 201 });
  } catch (error) {
    if (error instanceof RequestError) return apiError(error.message, error.status);
    const message = error instanceof Error ? error.message : 'Unable to create record';
    return apiError(message, 400);
  }
});
