import { z } from 'zod';
import { requireSuperAdmin } from '@/features/auth/server/authorize';
import { PUBLIC_PARTS, type PublicPart } from '@/features/visibility/public-parts';
import { readHiddenParts, saveHiddenParts } from '@/features/visibility/server/visibility';
import { apiError, handleErrors, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

const schema = z.object({ hidden: z.array(z.enum(PUBLIC_PARTS as [PublicPart, ...PublicPart[]])).max(PUBLIC_PARTS.length) });

export const GET = handleErrors(async () => {
  await requireSuperAdmin();
  return json({ ok: true, hidden: await readHiddenParts() });
});

export const PUT = handleErrors(async (request: Request) => {
  const session = await requireSuperAdmin();
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError('Validation failed', 400);
  await saveHiddenParts(parsed.data.hidden, session);
  return json({ ok: true, hidden: parsed.data.hidden });
});
