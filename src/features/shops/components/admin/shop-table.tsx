'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/feedback';
import { DataTable, type Column } from '@/features/admin/components/data-table';
import { RecordActions } from '@/features/admin/components/record-actions';
import { useRecordText } from '@/features/admin/hooks/use-record-text';
import type { AdminRecord } from '@/features/admin/record';
import { getBalanceLevel, getLatestRecordPerShop, getPeriodRank } from '@/lib/calculations';

const BALANCE_COLORS = { green: 'text-brand', amber: 'text-warn', red: 'text-danger' };

type Props = {
  caption: string;
  records: AdminRecord[];
  canExport: boolean;
  onView: (record: AdminRecord) => void;
  onEdit?: (record: AdminRecord) => void;
  onDelete?: (record: AdminRecord) => void;
};

/** One row for each shop and tenant, with the newest month. */
export function ShopTable({ caption, records, canExport, onView, onEdit, onDelete }: Props) {
  const t = useTranslations('admin');
  const common = useTranslations('common');
  const rent = useTranslations('rent');
  const balances = useTranslations('shopBalances');
  const text = useRecordText();
  const shops = useMemo(() => getLatestRecordPerShop(records).sort((a, b) => getPeriodRank(b) - getPeriodRank(a)), [records]);

  const columns = useMemo((): Column[] => {
    const plain = (key: string): Column => ({ key, label: common(key), text: (record) => text.value(key, record[key]) });
    const balance = (record: AdminRecord) => (record.creditAmount ? balances('creditAmount', { amount: text.money(record.creditAmount) }) : text.money(record.debtAmount));
    return [
      plain('shopName'),
      plain('ownerName'),
      { key: 'serialNumber', label: common('receiptNo'), isDetail: true, text: (record) => String(record.serialNumber || t('noReceiptNo')) },
      {
        key: 'vacated',
        label: common('status'),
        text: (record) => common(record.vacated ? 'vacated' : 'active'),
        show: (record) => <Badge tone={record.vacated ? 'danger' : 'good'}>{common(record.vacated ? 'vacated' : 'active')}</Badge>
      },
      { key: 'month', label: rent('lastRecorded'), text: (record) => (record.month && record.year ? `${text.month(record.month)} ${record.year}` : '-') },
      { key: 'paymentAmount', label: common('paymentReceived'), text: (record) => text.money(record.paymentAmount), isNumber: true },
      {
        key: 'debtAmount',
        label: common('shopBalance'),
        text: balance,
        show: (record) => <strong className={`font-semibold ${BALANCE_COLORS[getBalanceLevel(Number(record.debtAmount ?? 0), record.monthlyRent)]}`}>{balance(record)}</strong>,
        isNumber: true
      }
    ];
  }, [balances, common, rent, t, text]);

  return (
    <DataTable
      caption={caption}
      columns={columns}
      records={shops}
      canExport={canExport}
      actions={(record) => <RecordActions onView={() => onView(record)} onEdit={onEdit && (() => onEdit(record))} onDelete={onDelete && (() => onDelete(record))} />}
    />
  );
}
