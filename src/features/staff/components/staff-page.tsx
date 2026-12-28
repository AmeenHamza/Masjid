'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/features/admin/components/data-table';
import { LoadState } from '@/features/admin/components/load-state';
import { PageHeading } from '@/features/admin/components/page-heading';
import { RecordActions } from '@/features/admin/components/record-actions';
import { getRecordLabel } from '@/features/admin/components/record-label';
import { useDelete } from '@/features/admin/hooks/use-delete';
import { useRecordText } from '@/features/admin/hooks/use-record-text';
import { useRecords } from '@/features/admin/hooks/use-records';
import type { AdminRecord } from '@/features/admin/record';
import type { ResourceConfig } from '@/features/admin/resource-config';
import { useCan } from '@/features/auth/components/session-context';
import { AttendanceForm } from '@/features/staff/components/attendance-form';
import { AttendanceMarks } from '@/features/staff/components/attendance-marks';
import { NewStaffDialog } from '@/features/staff/components/new-staff-dialog';
import { StaffDetails } from '@/features/staff/components/staff-details';
import { usePrayerNames } from '@/features/staff/components/use-prayer-names';
import { getDaysOf, getPrayers, listStaff } from '@/features/staff/staff-list';

export default function StaffPage({ resource }: { resource: ResourceConfig }) {
  const t = useTranslations('staffAdmin');
  const admin = useTranslations('admin');
  const text = useRecordText();
  const names = usePrayerNames();
  const allowed = useCan(resource.key);
  const { records, status, reload } = useRecords(resource.apiPath);
  const { ask, dialog } = useDelete(resource.apiPath, reload);
  const [adding, setAdding] = useState(false);
  const [viewing, setViewing] = useState<AdminRecord | null>(null);
  const staff = useMemo(() => listStaff(records), [records]);

  const columns = useMemo((): Column[] => [
    { key: 'staffName', label: t('name'), text: (record) => String(record.staffName ?? '-') },
    { key: 'role', label: t('role'), text: (record) => text.option(String(record.role ?? '-')) },
    { key: 'dateKey', label: t('lastDay'), text: (record) => text.date(record.dateKey) },
    {
      key: 'attendance',
      label: t('attendance'),
      text: () => '',
      show: (record) => <AttendanceMarks prayers={getPrayers(record)} names={names} present={text.option('Present')} absent={text.option('Absent')} />
    }
  ], [t, text, names]);

  if (status !== 'ready') return <LoadState status={status} />;

  return (
    <div className="space-y-6">
      <PageHeading title={text.title(resource)} description={admin('about.staff-records')}>
        {allowed('add') ? <Button onClick={() => setAdding(true)}><Plus aria-hidden="true" className="h-4 w-4" />{t('newStaff')}</Button> : null}
      </PageHeading>
      {allowed('add') || allowed('edit') ? <AttendanceForm apiPath={resource.apiPath} records={records} staff={staff} onSaved={reload} /> : null}
      <DataTable
        caption={text.title(resource)}
        columns={columns}
        records={staff}
        canExport={false}
        actions={(record) => (
          <RecordActions
            onView={() => setViewing(record)}
            onDelete={allowed('delete') ? () => ask({ id: String(record._id), label: getRecordLabel(record, { withPeriod: false }), count: getDaysOf(records, record).length, scope: 'account', warning: 'staff' }) : undefined}
          />
        )}
      />
      {viewing ? <StaffDetails record={viewing} days={getDaysOf(records, viewing)} canReport={allowed('reports')} onClose={() => setViewing(null)} /> : null}
      {adding ? <NewStaffDialog apiPath={resource.apiPath} onSaved={reload} onClose={() => setAdding(false)} /> : null}
      {dialog}
    </div>
  );
}
