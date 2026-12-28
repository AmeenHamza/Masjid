import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { LanguageSwitcher } from '@/features/public-site/components/language-switcher';
import { getPublicLinks } from '@/features/public-site/components/public-links';
import { ThemeToggle } from '@/features/public-site/components/theme-toggle';
import type { SiteIdentity } from '@/features/public-site/server/site-identity';
import { getHiddenParts } from '@/features/visibility/server/visibility';
import type { Locale } from '@/i18n/config';

export async function SiteHeader({ locale, site }: { locale: Locale; site: SiteIdentity }) {
  const [t, hidden] = await Promise.all([getTranslations({ locale, namespace: 'common' }), getHiddenParts()]);
  const links = getPublicLinks(hidden ?? []);
  const controls = (
    <div className="flex items-center gap-2">
      <LanguageSwitcher locale={locale} label={t('switchLanguage')} />
      <ThemeToggle label={t('darkMode')} />
    </div>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface text-ink 950">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-surface focus:p-3 focus:text-ink">{t('skipToContent')}</a>
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 lg:px-6">
        <Link href="/" className="flex min-h-11 items-center text-base font-black leading-tight">{site.name}</Link>
        <nav aria-label={t('menu')} className="hidden items-center xl:flex">
          {links.map((link) => <Link key={link.key} href={link.href} className="flex min-h-11 items-center rounded-full px-3 text-sm font-semibold hover:bg-brand-tint">{t(link.key)}</Link>)}
        </nav>
        <div className="hidden xl:block">{controls}</div>
        <details className="group xl:hidden">
          <summary className="flex min-h-11 cursor-pointer list-none items-center rounded-full border border-line-strong px-4 text-sm font-bold [&::-webkit-details-marker]:hidden">{t('menu')}</summary>
          <nav aria-label={t('menu')} className="absolute inset-x-0 top-full grid max-h-[80vh] gap-1 overflow-y-auto border-b border-line bg-surface p-4 950 sm:grid-cols-2">
            {links.map((link) => <Link key={link.key} href={link.href} prefetch={false} className="flex min-h-11 items-center rounded-control px-4 font-semibold hover:bg-brand-tint">{t(link.key)}</Link>)}
            <div className="pt-3">{controls}</div>
          </nav>
        </details>
      </div>
    </header>
  );
}
