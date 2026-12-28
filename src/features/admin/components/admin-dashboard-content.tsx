'use client';

import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PageHeading } from '@/features/admin/components/page-heading';
import { formatPrayerTime } from '@/features/prayer-times/prayer-activity';
import type { PublicPrayerTimes } from '@/features/public-site/server/public-data';
import { formatCurrency, formatPeriod, type Period } from '@/lib/calculations';

/** Absent when the user may not see it; an empty value means it cannot be read, and is never shown as 0. */
type Figure<T> = { value: T | null | undefined } | undefined;

type AdminDashboardContentProps = {
  income: Figure<number>;
  donations: Figure<number>;
  projects: Figure<number>;
  gallery: Figure<number>;
  shops: Figure<{ period: Period; received: number; balance: number; vacated: number; withoutEntry: number }>;
  prayers: PublicPrayerTimes;
};

const PRAYERS = ['fajr', 'zohar', 'asr', 'maghrib', 'isha', 'juma'] as const;

function FigureCard({ label, color, children, extra }: { label: string; color: string; children: ReactNode; extra?: ReactNode }) {
  return (
    <Card className={`h-full border-emerald-900/10 bg-gradient-to-br to-white ${color}`}>
      <div className="text-sm font-medium text-slate-600">{label}</div>
      <div className="mt-2 text-3xl font-black tracking-tight">{children}</div>
      {extra}
    </Card>
  );
}

export function AdminDashboardContent({ income, donations, projects, gallery, shops, prayers }: AdminDashboardContentProps) {
  const locale = useLocale() as 'en' | 'ur';
  const t = useTranslations('admin');
  const tCommon = useTranslations('common');
  const tPrayers = useTranslations('prayers');
  const tBalances = useTranslations('shopBalances');
  const tUnavailable = useTranslations('unavailable');
  const shopRecordsHref = `${usePathname().match(/^\/(en|ur)(?=\/admin)/)?.[0] ?? ''}/admin/shop-records`;
  const rent = shops?.value;
  const period = rent ? formatPeriod(rent.period, locale) : '';
  const count = (value: number | null | undefined) => value ?? tUnavailable('short');
  const money = (value: number | null | undefined) => (value == null ? tUnavailable('short') : formatCurrency(value, 'PKR', locale));

  return (
    <div className="space-y-5 lg:space-y-8">
      <PageHeading title={t('dashboard')} description={t('dashboardDescription')} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {income ? <FigureCard label={tCommon('income')} color="from-emerald-50">{money(income.value)}</FigureCard> : null}
        {donations ? <FigureCard label={tCommon('donations')} color="from-amber-50">{money(donations.value)}</FigureCard> : null}
        {projects ? <FigureCard label={tCommon('projects')} color="from-sky-50">{count(projects.value)}</FigureCard> : null}
        {gallery ? <FigureCard label={tCommon('gallery')} color="from-fuchsia-50">{count(gallery.value)}</FigureCard> : null}
        {shops ? (
          <>
            <Link href={shopRecordsHref} className="block rounded-2xl focus-visible:ring-2 focus-visible:ring-emerald-400">
              <FigureCard label={rent ? tBalances('homeReceived', { period }) : t('rentReceived')} color="from-teal-50">{money(rent?.received)}</FigureCard>
            </Link>
            <Link href={shopRecordsHref} className="block rounded-2xl focus-visible:ring-2 focus-visible:ring-emerald-400">
              <FigureCard
                label={rent ? tBalances('owedByAll', { period }) : tBalances('heading')}
                color="from-amber-50"
                extra={rent ? (
                  <>
                    <p className="mt-2 text-sm text-slate-600">{tBalances('vacated')}: {money(rent.vacated)}</p>
                    <p className="mt-1 text-sm text-slate-600">{t('shopsWithoutEntry')}: {rent.withoutEntry}</p>
                  </>
                ) : null}
              >
                {money(rent?.balance)}
              </FigureCard>
            </Link>
          </>
        ) : null}
      </div>
      <Card className="border-emerald-900/10 bg-white/80">
        <h2 className="text-xl font-black sm:text-2xl">{t('todayPrayerTimes')}</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {PRAYERS.map((key) => (
            <Badge key={key} className="bg-emerald-700 text-white shadow-sm">
              {tPrayers(key)}: {prayers[key] ? formatPrayerTime(prayers[key], locale) : tUnavailable('short')}
            </Badge>
          ))}
        </div>
      </Card>
    </div>
  );
}
