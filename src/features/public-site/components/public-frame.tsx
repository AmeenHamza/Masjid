import type { ReactNode } from 'react';
import { Announcements } from '@/features/announcements/components/announcements';
import { AppSetup } from '@/features/pwa/components/app-setup';
import { KeepFresh } from '@/features/public-site/components/keep-fresh';
import { SiteFooter } from '@/features/public-site/components/site-footer';
import { SiteHeader } from '@/features/public-site/components/site-header';
import { getSiteIdentity } from '@/features/public-site/server/site-identity';
import type { Locale } from '@/i18n/config';

/** Header, footer and page width shared by every public page. */
export async function PublicFrame({ locale, children, isWide = false }: { locale: Locale; children: ReactNode; isWide?: boolean }) {
  const site = await getSiteIdentity(locale);
  return (
    <>
      <AppSetup locale={locale} />
      <KeepFresh renderedAt={Date.now()} />
      <Announcements locale={locale} />
      <SiteHeader locale={locale} site={site} />
      <main id="main" className={isWide ? '' : 'mx-auto min-h-[50vh] max-w-7xl px-4 py-8 lg:px-6'}>{children}</main>
      <SiteFooter locale={locale} site={site} />
    </>
  );
}
