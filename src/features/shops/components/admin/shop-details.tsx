'use client';

import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Facts } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/feedback';
import { ReportButtons } from '@/features/admin/components/record-details';
import { useRecordText } from '@/features/admin/hooks/use-record-text';
import type { AdminRecord } from '@/features/admin/record';
import { useReportSettings } from '@/features/reports/use-report-settings';
import { sortRentMonths } from '@/lib/calculations';

type Props = {
  record: AdminRecord;
  /** Every month of the same shop and tenant. */
  history: AdminRecord[];
  canReport: boolean;
  onClose: () => void;
  onEdit?: (record: AdminRecord) => void;
  onDelete?: (record: AdminRecord) => void;
};

/** One rent entry with its receipt, and below it every month of the shop. */
export function ShopDetails({ record, history, canReport, onClose, onEdit, onDelete }: Props) {
  const t = useTranslations('rent');
  const common = useTranslations('common');
  const admin = useTranslations('admin');
  const fields = useTranslations('fields');
  const text = useRecordText();
  const getSettings = useReportSettings();
  const describePeriod = (entry: AdminRecord) => `${text.month(entry.month)} ${entry.year ?? ''}`;

  const describe = (entry: AdminRecord) => [
    { label: common('receiptNo'), value: String(entry.serialNumber || admin('noReceiptNo')) },
    { label: t('paidOn'), value: text.date(entry.date || entry.buyDate) },
    { label: fields('previousBalance'), value: text.money(entry.previousBalance) },
    ...(entry.previousCredit ? [{ label: fields('previousCredit'), value: text.money(entry.previousCredit) }] : []),
    { label: common('monthlyRent'), value: text.money(entry.monthlyRent) },
    { label: t('paid'), value: text.money(entry.paymentAmount) },
    { label: t('remaining'), value: text.money(entry.debtAmount) },
    ...(entry.creditAmount ? [{ label: fields('creditAmount'), value: text.money(entry.creditAmount) }] : []),
    ...(entry.note ? [{ label: common('note'), value: String(entry.note) }] : [])
  ];

  async function printSlip(entry: AdminRecord) {
    const { printReceipt } = await import('@/features/shops/rent-receipt');
    await getSettings().then((settings) => printReceipt(settings, entry)).catch(() => toast.error(admin('reportFailed')));
  }

  return (
    <Dialog
      wide
      title={[record.shopName, record.ownerName].filter(Boolean).join(' — ')}
      description={<Badge tone={record.vacated ? 'danger' : 'good'}>{common(record.vacated ? 'vacated' : 'active')}</Badge>}
      closeLabel={common('close')}
      onClose={onClose}
      footer={canReport ? (
        <ReportButtons
          make={async (kind, settings) => {
            const receipt = await import('@/features/shops/rent-receipt');
            await (kind === 'print' ? receipt.printReceipt(settings, record) : receipt.downloadReceiptPdf(settings, record));
          }}
        />
      ) : null}
    >
      <h3 className="mb-2 text-subheading">{describePeriod(record)}</h3>
      <Facts items={describe(record)} />
      <h3 className="mb-2 mt-8 text-subheading">{t('allMonths', { count: history.length })}</h3>
      <ol className="space-y-3">
        {sortRentMonths(history).reverse().map((entry) => (
          <li key={String(entry._id)} className="rounded-control border border-line bg-sunken p-4">
            <h4 className="font-semibold">{describePeriod(entry)}</h4>
            <Facts items={describe(entry)} />
            <div className="mt-3 flex flex-wrap gap-2">
              {onEdit ? <Button variant="outline" size="sm" className="max-md:min-h-11" onClick={() => onEdit(entry)}>{common('edit')}</Button> : null}
              {canReport ? <Button variant="outline" size="sm" className="max-md:min-h-11" onClick={() => printSlip(entry)}>{t('printSlip')}</Button> : null}
              {onDelete ? <Button variant="outline" size="sm" className="text-danger max-md:min-h-11" onClick={() => onDelete(entry)}>{common('delete')}</Button> : null}
            </div>
          </li>
        ))}
      </ol>
    </Dialog>
  );
}
