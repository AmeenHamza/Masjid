import { z } from 'zod';
import { connectToDatabase } from '@/server/db/connect';
import { apiError, json } from '@/lib/api';
import { getServerSession } from '@/features/auth/server/session';
import { listDeleted, restoreRecords } from '@/features/admin/server/record-service';
import { resourceMap, type ResourceKey } from '@/features/admin/server/resource-map';
import { revalidatePublicData } from '@/features/public-site/server/revalidate-public';
import { RequestError } from '@/server/request-error';

export const dynamic = 'force-dynamic';

const restoreSchema = z.object({
  resource: z.string().refine((value) => Object.hasOwn(resourceMap, value)),
  group: z.string().regex(/^[a-f0-9]{24}$/)
});

export async function GET() {
  if (!(await getServerSession())) return apiError('Unauthorized', 401);
  try {
    await connectToDatabase();
    return json({ ok: true, items: await listDeleted() });
  } catch {
    return apiError('Database query failed', 503);
  }
}

/** Restores one entry of the list above. */
export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session) return apiError('Unauthorized', 401);

  const parsed = restoreSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError('Validation failed', 400);

  try {
    await connectToDatabase();
    const result = await restoreRecords(parsed.data.resource as ResourceKey, parsed.data.group, session);
    revalidatePublicData(parsed.data.resource);
    return json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof RequestError) return apiError(error.message, error.status);
    console.error('[admin] restore failed:', error);
    return apiError('Unable to restore record', 500);
  }
}
