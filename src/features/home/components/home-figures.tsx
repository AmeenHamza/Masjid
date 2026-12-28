import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import type { HomeData } from '@/features/home/server/home-data';
import type { PublicPage } from '@/features/visibility/public-parts';
import type { Locale } from '@/i18n/config';
import { formatCurrency, formatPeriod, getCurrentPeriod, getShopRentPeriod } from '@/lib/calculations';

type Figure = { page: PublicPage; href?: string; label: string; value?: string; notes?: string[] };

/** One figure per public page, each leading to the records behind it. */
export async function HomeFigures({ data: { metrics, projects, gallery, shows }, locale }: { data: HomeData; locale: Locale }) {
  const [t, nav, balances, unavailable] = await Promise.all([
    getTranslations({ locale, namespace: 'home' }),
    getTranslations({ locale, namespace: 'nav' }),
    getTranslations({ locale, namespace: 'shopBalances' }),
    getTranslations({ locale, namespace: 'unavailable' })
  ]);
  const money = (value: number | undefined) => (value === undefined ? undefined : formatCurrency(value, 'PKR', locale));
  const current = getCurrentPeriod();
  const month = formatPeriod(current, locale);
  const shopMonth = formatPeriod(metrics?.shopPeriod ?? getShopRentPeriod(current), locale);

  const figures: Figure[] = [
    { page: 'income', label: nav('income'), value: money(metrics?.totalIncome), notes: [month] },
    { page: 'expense', label: nav('expense'), value: money(metrics?.yearlyExpense), notes: [month] },
    { page: 'donations', href: `/donations?month=${current.month}&year=${current.year}`, label: nav('donation'), value: money(metrics?.totalDonation), notes: [month] },
    { page: 'shop', label: nav('shop'), value: money(metrics?.totalShopRentReceived), notes: [balances('homeReceived', { period: shopMonth })] },
    {
      page: 'shop',
      label: nav('shopBalance'),
      value: money(metrics?.totalShopBalance),
      notes: metrics ? [
        balances('owedByAll', { period: shopMonth }),
        ...(metrics.vacatedShopBalance > 0 ? [balances('homeVacated', { amount: money(metrics.vacatedShopBalance) ?? '' })] : []),
        ...(metrics.shopsWithoutEntry > 0 ? [balances('homeWithoutEntry', { count: metrics.shopsWithoutEntry, period: shopMonth })] : [])
      ] : []
    },
    { page: 'fitrah', label: nav('fitrah'), value: money(metrics?.totalFitrah), notes: [String(current.year)] },
    { page: 'projects', label: nav('project'), value: projects ? String(projects.length) : undefined },
    { page: 'gallery', label: nav('gallery'), value: gallery ? String(gallery.length) : undefined }
  ];

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 lg:px-6">
      <h2 className="mb-4 text-2xl font-black">{t('pagesHeading')}</h2>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {figures.filter((figure) => shows(figure.page)).map((figure) => (
          <li key={figure.label}>
            <Link href={figure.href ?? `/${figure.page}`} prefetch={false} className="block h-full rounded-2xl bg-emerald-800 p-5 text-white hover:bg-emerald-900">
              <span className="block font-semibold">{figure.label}</span>
              <span className="mt-2 block text-2xl font-black tabular-nums">{figure.value ?? unavailable('short')}</span>
              {figure.notes?.map((note) => <span key={note} className="mt-1 block text-sm leading-6">{note}</span>)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
