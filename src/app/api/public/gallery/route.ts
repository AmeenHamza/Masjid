import { json } from '@/lib/api';
import { getGallery } from '@/features/public-site/server/public-data';

export async function GET() {
  return json({ ok: true, items: await getGallery() });
}
