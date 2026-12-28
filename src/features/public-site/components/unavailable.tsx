import { getTranslations } from 'next-intl/server';
import { AutoRefresh } from '@/features/public-site/components/auto-refresh';
import { SiteFooter } from '@/features/public-site/components/site-footer';
import { SiteHeader } from '@/features/public-site/components/site-header';
import type { SiteSettings } from '@/features/public-site/server/public-data';

/** Shown instead of records or totals that cannot be read. */
export async function UnavailableNotice({ locale }: { locale: 'en' | 'ur' }) {
  const t = await getTranslations({ locale, namespace: 'unavailable' });
  return (
    <div role="status" className="rounded-[1.5rem] border border-amber-300 bg-amber-50 p-6 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
      <p className="text-lg font-black">{t('title')}</p>
      <p className="mt-2 leading-7">{t('records')}</p>
    </div>
  );
}

/** A whole page that has nothing to show without its records. */
export async function UnavailablePage({ locale, title, settings }: { locale: 'en' | 'ur'; title: string; settings: SiteSettings }) {
  return (
    <>
      <AutoRefresh />
      <SiteHeader phone={settings.phone} masjidName={settings.masjidName} />
      <main className="mx-auto min-h-[50vh] max-w-7xl px-4 py-10 lg:px-6">
        <h1 className="mb-6 text-4xl font-black tracking-tight text-slate-900 dark:text-white">{title}</h1>
        <UnavailableNotice locale={locale} />
      </main>
      <SiteFooter address={settings.address} phone={settings.phone} email={settings.email} />
    </>
  );
}
