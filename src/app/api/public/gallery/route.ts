import { apiError, json } from '@/lib/api';
import { loadPublicPage } from '@/features/visibility/server/visibility';
import { getGallery } from '@/features/public-site/server/public-data';

export async function GET() {
  const items = await loadPublicPage('gallery', getGallery);
  return items ? json({ ok: true, items }) : apiError('The gallery is unavailable', 503);
}
