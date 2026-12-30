import { z } from 'zod';
import { requirePermission, requireSuperAdmin } from '@/features/auth/server/authorize';
import { UNMARKED_RULES } from '@/features/site-options/options';
import { readSiteOptions, revalidateSiteOptions, saveSiteOptions } from '@/features/site-options/server/site-options';
import { getDueToday } from '@/features/staff/server/coming-prayers';
import { apiError, handleErrors, json } from '@/lib/api';
import { withTransaction } from '@/server/db/connect';

export const dynamic = 'force-dynamic';

/** With the times of today, so that the form knows which prayers still lie ahead. */
const answer = async () => {
  const [{ unmarked }, due] = await Promise.all([readSiteOptions(), getDueToday()]);
  return json({ ok: true, unmarked, due });
};

export const GET = handleErrors(async () => {
  await requirePermission('staff-records', 'view');
  return await answer();
});

export const PUT = handleErrors(async (request: Request) => {
  const admin = await requireSuperAdmin();
  const parsed = z.object({ unmarked: z.enum(UNMARKED_RULES) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError('Validation failed', 400);
  await withTransaction((session) => saveSiteOptions({ unmarkedAttendance: parsed.data.unmarked }, admin, session));
  revalidateSiteOptions();
  return await answer();
});
