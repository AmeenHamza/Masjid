'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LoadState } from '@/features/admin/components/load-state';
import { PageHeading } from '@/features/admin/components/page-heading';
import { RecordFormDialog } from '@/features/admin/components/record-form-dialog';
import { getRecordLabel } from '@/features/admin/components/record-label';
import { useDelete } from '@/features/admin/hooks/use-delete';
import { useRecordText } from '@/features/admin/hooks/use-record-text';
import { useRecords } from '@/features/admin/hooks/use-records';
import { useSave } from '@/features/admin/hooks/use-save';
import { getNewRecordDefaults, type AdminRecord } from '@/features/admin/record';
import type { ResourceConfig } from '@/features/admin/resource-config';
import { useCan } from '@/features/auth/components/session-context';
import { RentPaymentForm } from '@/features/shops/components/admin/rent-payment-form';
import { ShopDetails } from '@/features/shops/components/admin/shop-details';
import { ShopFilters } from '@/features/shops/components/admin/shop-filters';
import { ShopTable } from '@/features/shops/components/admin/shop-table';
import { ReceiptSearch } from '@/features/shops/components/receipt-search';
import { getLatestRecordPerShop, getShopKey } from '@/lib/calculations';

export default function ShopsPage({ resource }: { resource: ResourceConfig }) {
  const t = useTranslations('admin');
  const text = useRecordText();
  const allowed = useCan(resource.key);
  const { records, status, reload } = useRecords(resource.apiPath);
  const save = useSave(resource.apiPath, resource.fields, reload);
  const [editing, setEditing] = useState<AdminRecord | null>(null);
  /** The entry looked at; its whole shop is shown with it. */
  const [viewing, setViewing] = useState<AdminRecord | null>(null);
  /** The month being corrected in the payment form. */
  const [correcting, setCorrecting] = useState<AdminRecord | null>(null);
  const history = useMemo(() => (viewing ? records.filter((record) => getShopKey(record) === getShopKey(viewing)) : []), [records, viewing]);

  const { ask, dialog } = useDelete(resource.apiPath, async () => {
    const left = await reload();
    // Nothing on screen may still offer to edit what is gone.
    setCorrecting(null);
    setViewing((current) => (current && getLatestRecordPerShop(left.filter((record) => getShopKey(record) === getShopKey(current)))[0]) || null);
  });

  if (status !== 'ready') return <LoadState status={status} />;

  const askForShop = (record: AdminRecord) => ask({
    id: String(record._id),
    label: getRecordLabel(record, { withPeriod: false }),
    count: records.filter((item) => getShopKey(item) === getShopKey(record)).length,
    scope: 'account',
    warning: 'shop'
  });

  return (
    <div className="space-y-6">
      <PageHeading title={text.title(resource)} description={t('about.shop-records')}>
        {allowed('add') ? <Button onClick={() => setEditing(getNewRecordDefaults(resource.key))}><Plus aria-hidden="true" className="h-4 w-4" />{t('newRecord')}</Button> : null}
      </PageHeading>
      <div className="grid items-start gap-6 xl:grid-cols-[3fr_2fr]">
        {allowed('add') || allowed('edit') ? (
          <RentPaymentForm
            key={String(correcting?._id ?? 'new')}
            apiPath={resource.apiPath}
            records={records}
            correcting={correcting}
            onDone={() => setCorrecting(null)}
            onSaved={async (record) => { await reload(); setCorrecting(null); setViewing(record); }}
          />
        ) : null}
        <ReceiptSearch withoutNumber={records.filter((record) => !record.serialNumber).length} onSelect={setViewing} />
      </div>
      <ShopFilters records={records} canReport={allowed('reports')} />
      <ShopTable
        caption={text.title(resource)}
        records={records}
        canExport={allowed('reports')}
        onView={setViewing}
        onEdit={allowed('edit') ? setEditing : undefined}
        onDelete={allowed('delete') ? askForShop : undefined}
      />
      {viewing ? (
        <ShopDetails
          record={viewing}
          history={history}
          canReport={allowed('reports')}
          onClose={() => setViewing(null)}
          onEdit={allowed('edit') ? (record) => { setViewing(null); setCorrecting(record); } : undefined}
          onDelete={allowed('delete') ? (record) => ask({ id: String(record._id), label: getRecordLabel(record), count: 1, warning: 'rentMonth' }) : undefined}
        />
      ) : null}
      {editing ? <RecordFormDialog title={t(editing._id ? 'editRecord' : 'createRecord')} fields={resource.fields} record={editing} onSave={(values) => save(values, editing._id)} onClose={() => setEditing(null)} /> : null}
      {dialog}
    </div>
  );
}
