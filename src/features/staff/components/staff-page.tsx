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
import { useData } from '@/features/admin/hooks/use-data';
import { useCan, useSession } from '@/features/auth/components/session-context';
import type { UnmarkedRule } from '@/features/site-options/options';
import { AttendanceForm, type ChosenDay } from '@/features/staff/components/attendance-form';
import { AttendanceMarks } from '@/features/staff/components/attendance-marks';
import { NewStaffDialog } from '@/features/staff/components/new-staff-dialog';
import { ATTENDANCE_RULE_API, UnmarkedCard } from '@/features/staff/components/unmarked-card';
import { StaffDetails } from '@/features/staff/components/staff-details';
import { useMinute } from '@/features/staff/components/use-minute';
import { usePrayerNames } from '@/features/staff/components/use-prayer-names';
import type { DueTimes } from '@/features/staff/prayer-due';
import { getDaysOf, getPrayers, getStaffKey, listStaff, showDay } from '@/features/staff/staff-list';

export default function StaffPage({ resource }: { resource: ResourceConfig }) {
  const t = useTranslations('staffAdmin');
  const admin = useTranslations('admin');
  const text = useRecordText();
  const names = usePrayerNames();
  const allowed = useCan(resource.key);
  const { isSuper } = useSession();
  const { records: saved, status: recordsStatus, reload } = useRecords(resource.apiPath);
  const { data: rule, status: ruleStatus, reload: reloadRule } = useData<{ unmarked: UnmarkedRule; due: DueTimes }>(ATTENDANCE_RULE_API);
  const status = recordsStatus === 'ready' ? ruleStatus : recordsStatus;
  const { ask, dialog } = useDelete(resource.apiPath, reload);
  const [adding, setAdding] = useState(false);
  const [viewing, setViewing] = useState<AdminRecord | null>(null);
  const [chosen, setChosen] = useState<ChosenDay>();
  const now = useMinute();
  const records = useMemo(() => (rule ? saved.map((record) => showDay(record, rule.unmarked, rule.due, now)) : []), [saved, rule, now]);
  const staff = useMemo(() => listStaff(records), [records]);

  const columns = useMemo((): Column[] => [
    { key: 'staffName', label: t('name'), text: (record) => String(record.staffName ?? '-') },
    { key: 'role', label: t('role'), text: (record) => text.option(String(record.role ?? '-')) },
    { key: 'dateKey', label: t('lastDay'), text: (record) => text.date(record.dateKey) },
    {
      key: 'attendance',
      label: t('attendance'),
      text: () => '',
      show: (record) => <AttendanceMarks prayers={getPrayers(record)} names={names} present={text.option('Present')} absent={text.option('Absent')} notMarked={text.option('NotMarked')} later={text.option('Later')} />
    }
  ], [t, text, names]);

  const correct = (member: AdminRecord, date: string) => {
    setViewing(null);
    setChosen({ staffKey: getStaffKey(member), date, openedAt: Date.now() });
    document.getElementById('attendance-form')?.scrollIntoView({ block: 'start' });
  };

  if (status !== 'ready' || !rule) return <LoadState status={status} />;

  return (
    <div className="space-y-6">
      <PageHeading title={text.title(resource)} description={admin('about.staff-records')}>
        {allowed('add') ? <Button onClick={() => setAdding(true)}><Plus aria-hidden="true" className="h-4 w-4" />{t('newStaff')}</Button> : null}
      </PageHeading>
      {allowed('add') || allowed('edit') ? <div id="attendance-form" className="scroll-mt-20"><AttendanceForm key={JSON.stringify([rule.unmarked, chosen])} apiPath={resource.apiPath} records={saved} due={rule.due} now={now} staff={staff} unmarked={rule.unmarked} chosen={chosen} onSaved={reload} /></div> : null}
      {isSuper ? <UnmarkedCard unmarked={rule.unmarked} onSaved={reloadRule} /> : null}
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
      {viewing ? <StaffDetails record={viewing} days={getDaysOf(records, viewing)} canReport={allowed('reports')} onCorrect={allowed('edit') ? (date) => correct(viewing, date) : undefined} onClose={() => setViewing(null)} /> : null}
      {adding ? <NewStaffDialog apiPath={resource.apiPath} unmarked={rule.unmarked} onSaved={reload} onClose={() => setAdding(false)} /> : null}
      {dialog}
    </div>
  );
}
