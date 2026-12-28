import { json } from '@/lib/api';
import { getServerSession } from '@/features/auth/server/session';

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return json({ ok: false, session: null }, { status: 401 });
  }

  return json({ ok: true, session });
}
