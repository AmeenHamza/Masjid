'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Card, CardTitle } from '@/components/ui/card';
import { PageHeading } from '@/features/admin/components/page-heading';
import { useAdminPath } from '@/features/admin/hooks/use-admin-path';
import { useRecordText } from '@/features/admin/hooks/use-record-text';
import { formatPrayerTime } from '@/features/prayer-times/prayer-activity';
import type { PublicPrayerTimes } from '@/features/public-site/server/public-data';
import { formatPeriod, type Period } from '@/lib/calculations';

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

function FigureCard({ label, href, children, notes = [] }: { label: string; href: string; children: ReactNode; notes?: string[] }) {
  return (
    <Link href={href} className="block h-full rounded-panel border border-line bg-surface p-4 transition-colors duration-quick hover:border-brand">
      <span className="block text-sm text-soft">{label}</span>
      <span className="mt-1 block text-heading tabular-nums">{children}</span>
      {notes.map((note) => <span key={note} className="mt-1 block text-sm text-soft">{note}</span>)}
    </Link>
  );
}

export function AdminDashboardContent({ income, donations, projects, gallery, shops, prayers }: AdminDashboardContentProps) {
  const t = useTranslations('admin');
  const tCommon = useTranslations('common');
  const tPrayers = useTranslations('prayers');
  const tBalances = useTranslations('shopBalances');
  const tUnavailable = useTranslations('unavailable');
  const { prefix } = useAdminPath();
  const { locale, money } = useRecordText();
  const rent = shops?.value;
  const period = rent ? formatPeriod(rent.period, locale) : '';
  const count = (value: number | null | undefined) => value ?? tUnavailable('short');
  const amount = (value: number | null | undefined) => (value == null ? tUnavailable('short') : money(value));

  return (
    <div className="space-y-6">
      <PageHeading title={t('dashboard')} description={t('dashboardDescription')} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {income ? <FigureCard href={`${prefix}/admin/income-records`} label={tCommon('income')}>{amount(income.value)}</FigureCard> : null}
        {donations ? <FigureCard href={`${prefix}/admin/donations`} label={tCommon('donations')}>{amount(donations.value)}</FigureCard> : null}
        {shops ? (
          <>
            <FigureCard href={`${prefix}/admin/shop-records`} label={rent ? tBalances('homeReceived', { period }) : t('rentReceived')}>{amount(rent?.received)}</FigureCard>
            <FigureCard
              href={`${prefix}/admin/shop-records`}
              label={rent ? tBalances('owedByAll', { period }) : tBalances('heading')}
              notes={rent ? [`${tBalances('vacated')}: ${money(rent.vacated)}`, `${t('shopsWithoutEntry')}: ${rent.withoutEntry}`] : []}
            >
              {amount(rent?.balance)}
            </FigureCard>
          </>
        ) : null}
        {projects ? <FigureCard href={`${prefix}/admin/projects`} label={tCommon('projects')}>{count(projects.value)}</FigureCard> : null}
        {gallery ? <FigureCard href={`${prefix}/admin/gallery`} label={tCommon('gallery')}>{count(gallery.value)}</FigureCard> : null}
      </div>
      <Card>
        <CardTitle>{t('todayPrayerTimes')}</CardTitle>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {PRAYERS.map((key) => (
            <div key={key}>
              <dt className="text-sm text-soft">{tPrayers(key)}</dt>
              <dd className="text-subheading tabular-nums"><bdi>{prayers[key] ? formatPrayerTime(prayers[key], locale) : tUnavailable('short')}</bdi></dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
