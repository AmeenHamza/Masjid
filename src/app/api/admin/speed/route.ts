import { requireSuperAdmin } from '@/features/auth/server/authorize';
import { handleErrors, json } from '@/lib/api';
import { connectToDatabase } from '@/server/db/connect';
import { measureDatabaseDistance } from '@/server/db/distance';

export const dynamic = 'force-dynamic';

/** For checking a deployment, see docs/speed.md: where it runs and how far the database is from there. */
export const GET = handleErrors(async () => {
  await requireSuperAdmin();
  await connectToDatabase();
  return json({ ok: true, siteRegion: process.env.VERCEL_REGION ?? null, ...(await measureDatabaseDistance()) });
});
