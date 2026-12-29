import type { ReactNode } from 'react';
import { Announcements } from '@/features/announcements/components/announcements';
import { AppSetup } from '@/features/pwa/components/app-setup';
import { KeepFresh } from '@/features/public-site/components/keep-fresh';
import { SiteFooter } from '@/features/public-site/components/site-footer';
import { SiteHeader } from '@/features/public-site/components/site-header';
import { getSiteIdentity } from '@/features/public-site/server/site-identity';
import { getHiddenParts } from '@/features/visibility/server/visibility';
import type { Locale } from '@/i18n/config';

type Props = { locale: Locale; children: ReactNode; /** The name of the page. The Home page has none: its courtyard begins behind the header. */ title?: string; subtitle?: string; /** The page already ends with the address, under the night sky. */ isAfterVisit?: boolean };

/** Header, footer and the wall with its carved edge, shared by every public page. */
export async function PublicFrame({ locale, children, title, subtitle, isAfterVisit = false }: Props) {
  const [site, hidden] = await Promise.all([getSiteIdentity(locale), getHiddenParts()]);
  return (
    <>
      <AppSetup locale={locale} />
      <KeepFresh renderedAt={Date.now()} isIncomplete={!hidden} />
      <Announcements locale={locale} />
      <div className="relative">
        <SiteHeader locale={locale} site={site} isOnSky={!title} />
        {title ? (
          <main id="main">
            <div className="gutter pb-10 pt-6 md:pb-14 md:pt-10">
              <h1 className="text-title">{title}</h1>
              {subtitle ? <p className="mt-3 max-w-prose text-lg text-soft">{subtitle}</p> : null}
            </div>
            <div aria-hidden="true" className="carved-edge text-surface" />
            <div className="gutter min-h-[50vh] bg-surface pb-24 pt-10">{children}</div>
          </main>
        ) : <main id="main">{children}</main>}
      </div>
      <SiteFooter locale={locale} site={site} isOnWall={Boolean(title)} isAfterVisit={isAfterVisit} />
    </>
  );
}
