import { can } from '@/features/auth/permissions';
import { requirePermission } from '@/features/auth/server/authorize';
import { listHistory } from '@/features/admin/server/record-service';
import { resourceMap, type ResourceKey } from '@/features/admin/server/resource-map';
import { handleErrors, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

export const GET = handleErrors(async (request: Request) => {
  const session = await requirePermission('history', 'view');
  // The history repeats the values of a record, so it only covers sections the user may see.
  const sections = session.isSuper ? undefined : (Object.keys(resourceMap) as ResourceKey[]).filter((section) => can(session, section, 'view'));

  const params = new URL(request.url).searchParams;
  const page = Math.max(1, Math.trunc(Number(params.get('page'))) || 1);
  return json({ ok: true, ...(await listHistory({ page, resource: params.get('resource') ?? undefined, sections })) });
}, 'Database query failed', 503);
