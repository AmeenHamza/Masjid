import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { UrduWords } from '@/features/content/components/words';
import { NotificationButton } from '@/features/notifications/components/notification-button';
import { InstallButton } from '@/features/pwa/components/install-button';
import { getPublicLinks } from '@/features/public-site/components/public-links';
import type { SiteIdentity } from '@/features/public-site/server/site-identity';
import { getHiddenParts } from '@/features/visibility/server/visibility';
import type { Locale } from '@/i18n/config';
import { getCurrentPeriod } from '@/lib/calculations';

export async function SiteFooter({ locale, site, isOnWall, isAfterVisit = false }: { locale: Locale; site: SiteIdentity; isOnWall: boolean; /** The visit section above already has the address. */ isAfterVisit?: boolean }) {
  const [t, app, hidden] = await Promise.all([getTranslations({ locale, namespace: 'common' }), getTranslations({ locale, namespace: 'app' }), getHiddenParts()]);

  return (
    <footer className={isOnWall ? 'bg-surface' : ''}>
      {isAfterVisit ? null : <div aria-hidden="true" className="carved-edge text-deep" />}
      <div className={`gutter pb-8 pt-10 text-on-night ${isAfterVisit ? 'bg-night' : 'bg-deep'}`}>
        <div className="flex flex-wrap justify-between gap-x-16 gap-y-10">
          <div className="flex-[1_1_20rem]">
            {isAfterVisit ? null : <FooterAddress site={site} />}
            <div className={`flex flex-wrap gap-3 ${isAfterVisit ? '' : 'mt-5'}`}>
              <NotificationButton locale={locale} />
              <InstallButton texts={{ install: app('install'), iphone: app('installOnIphone') }} />
            </div>
          </div>
          <nav aria-label={t('pages')} className="grid flex-[1_1_18rem] grid-cols-2 content-start gap-x-6 sm:grid-cols-3">
            {getPublicLinks(hidden ?? []).map((link) => <Link key={link.key} href={link.href} prefetch={false} className="flex min-h-11 items-center underline-offset-4 hover:underline">{t(link.key)}</Link>)}
          </nav>
        </div>
        <div className="mt-10 flex flex-wrap justify-between gap-x-6 gap-y-1 text-sm">
          <p>&copy; {getCurrentPeriod().year} <UrduWords>{site.name}</UrduWords></p>
          <p dir="ltr" lang="en">Made by <a href="https://brandwings.online" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center underline underline-offset-4">Brandwings</a></p>
        </div>
      </div>
    </footer>
  );
}

function FooterAddress({ site }: { site: SiteIdentity }) {
  return (
    <address className="not-italic">
      <h2 className="relative text-heading"><UrduWords>{site.name}</UrduWords></h2>
      <p className="mt-3"><UrduWords>{site.address}</UrduWords></p>
      {site.phone ? <a href={`tel:${site.phone.replace(/[^\d+]/g, '')}`} className="flex min-h-11 w-fit items-center underline underline-offset-4"><bdi dir="ltr" lang="en">{site.phone}</bdi></a> : null}
      {site.email ? <a href={`mailto:${site.email}`} className="flex min-h-11 w-fit items-center break-all underline underline-offset-4"><bdi dir="ltr" lang="en">{site.email}</bdi></a> : null}
    </address>
  );
}
