import { SiteFooterBar, type SiteFooterProps } from '@/features/public-site/components/site-footer-bar';
import { getHiddenParts } from '@/features/visibility/server/visibility';

export async function SiteFooter(props: SiteFooterProps) {
  return <SiteFooterBar {...props} hidden={(await getHiddenParts()) ?? []} />;
}
