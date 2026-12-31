import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { LanguageSwitcher } from '@/features/public-site/components/language-switcher';
import { ClampedText } from '@/features/content/components/clamped-text';
import { shortenText } from '@/features/content/written-words';
import { getPublicLinks } from '@/features/public-site/components/public-links';
import { ThemeToggle } from '@/features/public-site/components/theme-toggle';
import { UrduWord } from '@/features/public-site/components/urdu-word';
import type { SiteIdentity } from '@/features/public-site/server/site-identity';
import { getHiddenParts } from '@/features/visibility/server/visibility';
import type { Locale } from '@/i18n/config';

/** Longer names are written smaller, very long ones are cut: two lines on the smallest phone. */
const LONG_NAME = 28;
const MAX_NAME = 42;

/** On the Home page it stands on the sky and takes its colour from it. */
export async function SiteHeader({ locale, site, isOnSky }: { locale: Locale; site: SiteIdentity; isOnSky: boolean }) {
  const [t, hidden] = await Promise.all([getTranslations({ locale, namespace: 'common' }), getHiddenParts()]);
  const links = getPublicLinks(hidden ?? []);
  const name = shortenText(site.name, MAX_NAME);

  return (
    <header className={`gutter z-40 flex items-center justify-between gap-x-3 py-3 sm:gap-x-6 ${isOnSky ? 'sky-text absolute inset-x-0 top-0 text-scene' : 'relative text-ink'}`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-surface focus:p-3 focus:text-ink">{t('skipToContent')}</a>
      <Link href="/" aria-label={name.isShortened ? site.name : undefined} className="flex min-h-11 min-w-0 flex-1 items-center font-semibold xl:max-w-64">
        <ClampedText as="span" className={`pointer-events-none line-clamp-2 ${site.name.length > LONG_NAME ? 'text-sm sm:text-base' : 'text-base sm:text-lg'}`}>{name.text}</ClampedText>
      </Link>
      <div className="hidden items-center gap-x-6 xl:flex">
        <nav aria-label={t('menu')} className="flex items-center gap-x-6">
          {links.map((link) => <Link key={link.key} href={link.href} className="flex min-h-11 min-w-11 items-center justify-center underline-offset-8 hover:underline">{t(link.key)}</Link>)}
        </nav>
        <ThemeToggle label={t('darkMode')} />
      </div>
      <LanguageSwitcher target={locale === 'ur' ? 'en' : 'ur'} label={t('switchLanguage')}>{locale === 'ur' ? 'English' : <UrduWord word="urdu" size={2} />}</LanguageSwitcher>
      <details className="shrink-0 xl:hidden">
        <summary className="flex min-h-12 min-w-11 cursor-pointer list-none items-center justify-end gap-3 font-medium [&::-webkit-details-marker]:hidden">
          <span className="max-sm:sr-only">{t('menu')}</span>
          <svg aria-hidden="true" viewBox="0 0 24 14" className="h-3.5 w-6" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M0 2H24M0 12H24" /></svg>
        </summary>
        <div className="absolute inset-x-0 top-full border-y-[3px] border-line-strong bg-surface text-ink motion-safe:animate-fade">
          <nav aria-label={t('menu')} className="gutter grid max-h-[70dvh] grid-cols-2 gap-x-6 overflow-y-auto py-4 sm:grid-cols-3">
            {links.map((link) => <Link key={link.key} href={link.href} prefetch={false} className="flex min-h-12 items-center border-b border-line text-lg">{t(link.key)}</Link>)}
          </nav>
          <div className="gutter pb-4"><ThemeToggle label={t('darkMode')} /></div>
        </div>
      </details>
    </header>
  );
}
