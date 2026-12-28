import { requireSession } from '@/features/auth/server/authorize';
import { handleErrors, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

export const GET = handleErrors(async () => json({ ok: true, session: await requireSession() }));
