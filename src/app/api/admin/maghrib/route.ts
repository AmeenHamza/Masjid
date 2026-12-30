import { z } from 'zod';
import { requirePermission, requireSuperAdmin } from '@/features/auth/server/authorize';
import { changePrayerTimes } from '@/features/notifications/server/automatic';
import { isNearSunset, MAX_MAGHRIB_MINUTES, PLACE_LIMITS } from '@/features/prayer-times/maghrib';
import { minutesToCanonical24, parsePrayerTimeToMinutes } from '@/features/prayer-times/prayer-activity';
import { MAGHRIB_FAR_FROM_SUNSET, setManualMaghrib } from '@/features/prayer-times/server/prayer-times-service';
import { readPrayerTimesOf } from '@/features/prayer-times/server/shown-times';
import { revalidatePublicData } from '@/features/public-site/server/revalidate-public';
import { readSiteOptions, revalidateSiteOptions, saveSiteOptions, type StoredOptions } from '@/features/site-options/server/site-options';
import { apiError, handleErrors, json } from '@/lib/api';
import { getTodayKey } from '@/lib/calculations';
import { withTransaction } from '@/server/db/connect';
import { RequestError } from '@/server/request-error';

export const dynamic = 'force-dynamic';

const within = ([low, high]: readonly [number, number]) => z.number().min(low).max(high);
const schema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('automatic'),
    // Both or neither: without them, the place stays as it is.
    place: z.object({ latitude: within(PLACE_LIMITS.latitude), longitude: within(PLACE_LIMITS.longitude) }).optional(),
    minutes: z.number().int().min(-MAX_MAGHRIB_MINUTES).max(MAX_MAGHRIB_MINUTES)
  }),
  z.object({ mode: z.literal('manual'), time: z.string().max(20) })
]);

const answer = async () => {
  const [{ maghrib: rule }, times] = await Promise.all([readSiteOptions(), readPrayerTimesOf(getTodayKey())]);
  return json({ ok: true, rule, time: times.maghrib });
};

export const GET = handleErrors(async () => {
  await requirePermission('prayer-times', 'view');
  return await answer();
});

export const PUT = handleErrors(async (request: Request) => {
  const admin = await requireSuperAdmin();
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError('Validation failed', 400, parsed.error.flatten());
  const wanted = parsed.data;

  let time = '';
  if (wanted.mode === 'manual') {
    if (!isNearSunset(wanted.time, getTodayKey(), (await readSiteOptions()).maghrib)) return apiError(MAGHRIB_FAR_FROM_SUNSET, 400);
    time = minutesToCanonical24(parsePrayerTimeToMinutes(wanted.time)!);
  }
  const changes: StoredOptions = wanted.mode === 'manual'
    ? { maghribMode: 'manual' }
    : { maghribMode: 'automatic', maghribMinutes: wanted.minutes, ...wanted.place };

  await changePrayerTimes(admin, () => withTransaction(async (session) => {
    if (time && !(await setManualMaghrib(time, admin, session))) throw new RequestError('Save the other prayer times first.');
    await saveSiteOptions(changes, admin, session);
  }));
  revalidateSiteOptions();
  revalidatePublicData('prayer-times');
  return await answer();
});
