import { isContentPart } from '@/features/home-content/parts';
import { CONTENT_SCHEMAS } from '@/features/home-content/schemas';
import { readContent, requireContentAccess, saveContent } from '@/features/home-content/server/save-content';
import { apiError, handleErrors, json } from '@/lib/api';
import { requireSession } from '@/features/auth/server/authorize';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ part: string }> };

export const GET = handleErrors(async (_request: Request, { params }: Params) => {
  const { part } = await params;
  await requireSession();
  if (!isContentPart(part)) return apiError('Unknown part', 404);
  await requireContentAccess(part, 'view');
  return json({ ok: true, values: await readContent(part) });
});

export const PATCH = handleErrors(async (request: Request, { params }: Params) => {
  const { part } = await params;
  await requireSession();
  if (!isContentPart(part)) return apiError('Unknown part', 404);
  const session = await requireContentAccess(part, 'edit');
  const parsed = CONTENT_SCHEMAS[part].safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError('Validation failed', 400, parsed.error.flatten());
  await saveContent(part, parsed.data, session);
  return json({ ok: true, values: parsed.data });
});
