import { SiteHeaderBar } from '@/features/public-site/components/site-header-bar';
import { getHiddenParts } from '@/features/visibility/server/visibility';

export async function SiteHeader(props: { phone?: string; masjidName?: string }) {
  return <SiteHeaderBar {...props} hidden={(await getHiddenParts()) ?? []} />;
}
