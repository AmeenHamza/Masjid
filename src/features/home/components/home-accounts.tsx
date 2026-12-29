import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { buttonStyle } from '@/components/ui/button-style';
import { HomeBand } from '@/features/home/components/home-band';
import { MoneyBar, type MoneyPart } from '@/features/home/components/money-bar';
import { ACCOUNT_PAGES, type Band } from '@/features/home/plan-sections';
import type { HomeData } from '@/features/home/server/home-data';
import { UnavailableNotice } from '@/features/public-site/components/unavailable';
import type { Locale } from '@/i18n/config';
import { formatCurrency, formatPeriod, getCurrentPeriod, getShopRentPeriod } from '@/lib/calculations';

/** What came in and what was spent this month, drawn to the same scale, and what the shops still owe. */
export async function HomeAccounts({ band, data: { metrics, shows }, locale }: { band: Band; data: HomeData; locale: Locale }) {
  const [t, common, balances] = await Promise.all([
    getTranslations({ locale, namespace: 'accounts' }),
    getTranslations({ locale, namespace: 'common' }),
    getTranslations({ locale, namespace: 'shopBalances' })
  ]);
  const money = (value: number) => formatCurrency(value, 'PKR', locale);
  const current = getCurrentPeriod();
  const month = formatPeriod(current, locale);
  const rentMonth = formatPeriod(metrics?.shopPeriod ?? getShopRentPeriod(current), locale);
  const pages = ACCOUNT_PAGES.filter((page) => shows(page));

  const received: MoneyPart[] = metrics ? [
    ...(shows('shop') ? [{ label: t('rent', { period: rentMonth }), amount: metrics.totalShopRentReceived, tone: 'rent' as const }] : []),
    ...(shows('donations') ? [{ label: t('donations'), amount: metrics.totalDonation, tone: 'donations' as const }] : []),
    ...(shows('income') ? [{ label: t('other'), amount: metrics.otherIncome, tone: 'other' as const }] : [])
  ] : [];
  // A hidden page takes its part away, and what is left must not pass for the total of the Income page.
  const isWhole = shows('shop', 'donations', 'income');
  const receivedTotal = received.reduce((sum, part) => sum + part.amount, 0);
  const spent = metrics && shows('expense') ? metrics.yearlyExpense : 0;
  const scale = Math.max(receivedTotal, spent);

  return (
    <HomeBand band={band}><div className="flex flex-wrap gap-x-16 gap-y-12">
      <div className="flex-[1_1_18rem]">
        <h2 className="text-heading">{t('heading')}</h2>
        <p className="mt-4 max-w-[38ch]">{t('period', { period: month })}{shows('shop') ? ` ${t('rentPeriod', { period: rentMonth })}` : ''}</p>
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
          <Link href={`/${pages[0]}`} className={buttonStyle('primary', 'lg')}>{t('all')}</Link>
          {pages.slice(1).map((page) => <Link key={page} href={`/${page}`} prefetch={false} className="inline-flex min-h-12 min-w-11 items-center underline underline-offset-4">{common(page)}</Link>)}
        </div>
      </div>
      {metrics ? (
        <div className="flex min-w-0 flex-[2_1_32rem] flex-col gap-8 max-sm:basis-full">
          {received.length ? <MoneyBar label={t(isWhole ? 'received' : 'receivedPart', { period: month })} total={money(receivedTotal)} parts={received} scale={scale} money={money} /> : null}
          {shows('expense') ? <MoneyBar label={t('spent', { period: month })} total={money(spent)} parts={[{ label: t('running'), amount: spent, tone: 'spent' }]} scale={scale} money={money} /> : null}
          <dl className="grid gap-y-4">
            {shows('shop') ? (
              <div className="flex flex-wrap justify-between gap-x-6 border-t-[3px] border-line-strong pt-4">
                <FigureText label={balances('owedByAll', { period: rentMonth })} value={money(metrics.totalShopBalance)} />
                {metrics.vacatedShopBalance > 0 ? <dd className="basis-full text-sm text-soft">{balances('homeVacated', { amount: money(metrics.vacatedShopBalance) })}</dd> : null}
                {metrics.shopsWithoutEntry > 0 ? <dd className="basis-full text-sm text-soft">{balances('homeWithoutEntry', { count: metrics.shopsWithoutEntry, period: rentMonth })}</dd> : null}
              </div>
            ) : null}
            {shows('fitrah') ? <div className="flex flex-wrap justify-between gap-x-6 border-t border-line pt-4"><FigureText label={t('fitrah', { year: String(current.year) })} value={money(metrics.totalFitrah)} /></div> : null}
          </dl>
        </div>
      ) : <div className="flex-[2_1_32rem] max-sm:basis-full"><UnavailableNotice locale={locale} /></div>}
    </div></HomeBand>
  );
}

function FigureText({ label, value }: { label: string; value: string }) {
  return <><dt>{label}</dt><dd className="font-semibold tabular-nums">{value}</dd></>;
}
