import { z } from 'zod';
import { requireSuperAdmin } from '@/features/auth/server/authorize';
import { MOVABLE_SECTIONS, PUBLIC_PARTS, type PublicPart } from '@/features/visibility/public-parts';
import { readSiteLayout, saveSiteLayout } from '@/features/visibility/server/visibility';
import { apiError, handleErrors, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

const schema = z.object({
  hidden: z.array(z.enum(PUBLIC_PARTS as [PublicPart, ...PublicPart[]])).max(PUBLIC_PARTS.length),
  // Every section exactly once.
  homeOrder: z.array(z.enum(MOVABLE_SECTIONS)).length(MOVABLE_SECTIONS.length).refine((order) => new Set(order).size === order.length).optional()
});

export const GET = handleErrors(async () => {
  await requireSuperAdmin();
  return json({ ok: true, ...(await readSiteLayout()) });
});

export const PUT = handleErrors(async (request: Request) => {
  const session = await requireSuperAdmin();
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError('Validation failed', 400);
  await saveSiteLayout(parsed.data, session);
  return json({ ok: true, ...(await readSiteLayout()) });
});
