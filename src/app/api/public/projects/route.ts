import { apiError, json } from '@/lib/api';
import { loadPublicPage } from '@/features/visibility/server/visibility';
import { getProjects } from '@/features/public-site/server/public-data';

export async function GET() {
  const items = await loadPublicPage('projects', getProjects);
  return items ? json({ ok: true, items }) : apiError('Projects are unavailable', 503);
}
