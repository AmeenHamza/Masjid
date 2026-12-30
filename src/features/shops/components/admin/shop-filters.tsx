'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Card, CardTitle, Facts } from '@/components/ui/card';
import { getFilterPeriod, isInFilters, RecordFilters, type Filters } from '@/features/admin/components/record-filters';
import { ReportDownload } from '@/features/admin/components/report-download';
import { useRecordText } from '@/features/admin/hooks/use-record-text';
import { listValues, type AdminRecord } from '@/features/admin/record';
import { ShopBalanceSummary } from '@/features/shops/components/shop-balance-summary';
import { buildShopReportTotals, SHOP_REPORT_COLUMNS, summarizeShopBalances } from '@/features/shops/shop-report';
import { buildPeriodLabel, sumBy, sumLatestBalances } from '@/lib/calculations';

/** The rent report: the entries of the chosen shops and month, their totals, and what is still owed. */
export function ShopFilters({ records, canReport }: { records: AdminRecord[]; canReport: boolean }) {
  const t = useTranslations('rent');
  const common = useTranslations('common');
  const text = useRecordText();
  const [filters, setFilters] = useState<Filters>({});
  const { month, year } = getFilterPeriod(filters);
  const { shopName = '', ownerName = '' } = filters;

  const chosen = useMemo(() => records.filter((record) => isInFilters(record, { shopName, ownerName })), [records, shopName, ownerName]);
  const listed = useMemo(() => records.filter((record) => isInFilters(record, filters)), [records, filters]);
  const allShops = !shopName && !ownerName;

  return (
    <section className="space-y-4">
      <Card>
        <CardTitle note={t('reportNote')}>{t('report')}</CardTitle>
        <RecordFilters
          records={records}
          value={filters}
          onChange={setFilters}
          lists={[
            { name: 'shopName', label: common('shop'), all: t('allShops'), options: listValues(records, 'shopName') },
            { name: 'ownerName', label: common('ownerName'), all: common('allOwners'), options: listValues(shopName ? records.filter((record) => isInFilters(record, { shopName })) : records, 'ownerName') }
          ]}
        >
          {canReport ? (
            <ReportDownload
              title="Shop Rent Report"
              periodLabel={`${shopName || 'All Shops'} — ${buildPeriodLabel(month, year)}`}
              columns={SHOP_REPORT_COLUMNS}
              records={listed.map((record) => ({ ...record, date: record.date || record.buyDate }))}
              totals={buildShopReportTotals({ listed, chosen, month, year, allShops })}
            />
          ) : null}
        </RecordFilters>
        <Facts
          className="mt-4 sm:grid-cols-3"
          items={[
            { label: t('entries'), value: listed.length },
            { label: common('shopReceived'), value: text.money(sumBy(listed, 'paymentAmount')) },
            { label: t('balanceListed'), value: text.money(sumLatestBalances(listed)) }
          ]}
        />
      </Card>
      {records.length ? <ShopBalanceSummary summary={summarizeShopBalances(chosen, month, year)} allShops={allShops} /> : null}
    </section>
  );
}
