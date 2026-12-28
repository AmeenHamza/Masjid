'use client';

import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatPrayerTime } from '@/features/prayer-times/prayer-activity';
import type { PublicPrayerTimes, SummaryMetricsData } from '@/features/public-site/server/public-data';
import { formatCurrency, formatPeriod } from '@/lib/calculations';

interface AdminDashboardContentProps {
  /** Null when it cannot be read; shown as unavailable, never as 0. */
  metrics: SummaryMetricsData | null;
  projects: unknown[] | null;
  gallery: unknown[] | null;
  prayers: PublicPrayerTimes;
}

export function AdminDashboardContent({ metrics, projects, gallery, prayers }: AdminDashboardContentProps) {
  const locale = useLocale() as 'en' | 'ur';
  const t = useTranslations('admin');
  const tCommon = useTranslations('common');
  const tPrayers = useTranslations('prayers');
  const tBalances = useTranslations('shopBalances');
  const tUnavailable = useTranslations('unavailable');
  const shopRecordsHref = `${usePathname().match(/^\/(en|ur)(?=\/admin)/)?.[0] ?? ''}/admin/shop-records`;
  const period = metrics ? formatPeriod(metrics.shopPeriod, locale) : '';
  const show = (value: string | number | undefined) => value ?? tUnavailable('short');
  const money = (value: number | undefined) => (value === undefined ? tUnavailable('short') : formatCurrency(value, 'PKR', locale));
  const prayerKeys = ['fajr', 'zohar', 'asr', 'maghrib', 'isha', 'juma'] as const;

  return (
    <div className="space-y-5 lg:space-y-8">
      <div className="rounded-3xl border border-emerald-900/10 bg-white/80 p-4 shadow-sm sm:p-6">
        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{t('dashboard')}</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600 sm:text-base">{t('dashboardDescription')}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-emerald-900/10 bg-gradient-to-br from-emerald-50 to-white">
          <div className="text-sm font-medium text-slate-500">{tCommon('income')}</div>
          <div className="mt-2 text-3xl font-black tracking-tight">{money(metrics?.totalIncome)}</div>
        </Card>
        <Card className="border-emerald-900/10 bg-gradient-to-br from-amber-50 to-white">
          <div className="text-sm font-medium text-slate-500">{tCommon('donations')}</div>
          <div className="mt-2 text-3xl font-black tracking-tight">{money(metrics?.totalDonation)}</div>
        </Card>
        <Card className="border-emerald-900/10 bg-gradient-to-br from-sky-50 to-white">
          <div className="text-sm font-medium text-slate-500">{tCommon('projects')}</div>
          <div className="mt-2 text-3xl font-black tracking-tight">{show(projects?.length)}</div>
        </Card>
        <Card className="border-emerald-900/10 bg-gradient-to-br from-fuchsia-50 to-white">
          <div className="text-sm font-medium text-slate-500">{tCommon('gallery')}</div>
          <div className="mt-2 text-3xl font-black tracking-tight">{show(gallery?.length)}</div>
        </Card>
        <Link href={shopRecordsHref} className="block rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400">
          <Card className="border-emerald-900/10 bg-gradient-to-br from-teal-50 to-white transition hover:shadow-md">
            <div className="text-sm font-medium text-slate-500">{metrics ? tBalances('homeReceived', { period }) : t('rentReceived')}</div>
            <div className="mt-2 text-3xl font-black tracking-tight">{money(metrics?.totalShopRentReceived)}</div>
          </Card>
        </Link>
        <Link href={shopRecordsHref} className="block rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400">
          <Card className="border-emerald-900/10 bg-gradient-to-br from-amber-50 to-white transition hover:shadow-md">
            <div className="text-sm font-medium text-slate-500">{metrics ? tBalances('owedByAll', { period }) : tBalances('heading')}</div>
            <div className="mt-2 text-3xl font-black tracking-tight">{money(metrics?.totalShopBalance)}</div>
            {metrics ? <p className="mt-2 text-sm text-slate-600">{tBalances('vacated')}: {money(metrics.vacatedShopBalance)}</p> : null}
            {metrics ? <p className="mt-1 text-sm text-slate-600">{t('shopsWithoutEntry')}: {metrics.shopsWithoutEntry}</p> : null}
          </Card>
        </Link>
      </div>
      <Card className="border-emerald-900/10 bg-white/80">
        <h2 className="text-xl font-black sm:text-2xl">{t('todayPrayerTimes')}</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {prayerKeys.map((key) => {
            const prayerLabel = tPrayers(key);
            const value = prayers[key];
            return (
              <Badge key={key} className="bg-emerald-700 text-white shadow-sm">
                {prayerLabel}: {value ? formatPrayerTime(value, locale) : tUnavailable('short')}
              </Badge>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
