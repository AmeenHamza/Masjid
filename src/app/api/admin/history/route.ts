import { connectToDatabase } from '@/server/db/connect';
import { apiError, json } from '@/lib/api';
import { getServerSession } from '@/features/auth/server/session';
import { listHistory } from '@/features/admin/server/record-service';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  if (!(await getServerSession())) return apiError('Unauthorized', 401);

  const params = new URL(request.url).searchParams;
  const page = Math.max(1, Math.trunc(Number(params.get('page'))) || 1);
  try {
    await connectToDatabase();
    return json({ ok: true, ...(await listHistory({ page, resource: params.get('resource') ?? undefined })) });
  } catch {
    return apiError('Database query failed', 503);
  }
}
