'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card, CardTitle, Facts } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/feedback';
import { LoadState } from '@/features/admin/components/load-state';
import { PageHeading } from '@/features/admin/components/page-heading';
import { RecordActions } from '@/features/admin/components/record-actions';
import { RecordFormDialog } from '@/features/admin/components/record-form-dialog';
import { getRecordLabel } from '@/features/admin/components/record-label';
import { useDelete } from '@/features/admin/hooks/use-delete';
import { useRecordText } from '@/features/admin/hooks/use-record-text';
import { useRecords } from '@/features/admin/hooks/use-records';
import { useSave } from '@/features/admin/hooks/use-save';
import { getNewRecordDefaults, type AdminRecord } from '@/features/admin/record';
import type { ResourceConfig } from '@/features/admin/resource-config';
import { useCan } from '@/features/auth/components/session-context';
import { formatPrayerTime } from '@/features/prayer-times/prayer-activity';

const PRAYERS = ['fajr', 'zohar', 'asr', 'maghrib', 'isha', 'juma'] as const;

export default function PrayerTimesPage({ resource }: { resource: ResourceConfig }) {
  const t = useTranslations('admin');
  const prayers = useTranslations('prayers');
  const text = useRecordText();
  const allowed = useCan(resource.key);
  const { records, status, reload } = useRecords(resource.apiPath);
  const save = useSave(resource.apiPath, resource.fields, reload);
  const { ask, dialog } = useDelete(resource.apiPath, reload);
  const [editing, setEditing] = useState<AdminRecord | null>(null);
  // The API returns the active timetable first; the rest are kept as history.
  const active = records[0];
  const mayChange = allowed('edit') || (allowed('add') && !active);

  return (
    <div className="space-y-4">
      <PageHeading title={text.title(resource)} description={t('about.prayer-times')}>
        {mayChange && status === 'ready' ? <Button onClick={() => setEditing(active ?? getNewRecordDefaults(resource.key))}>{t('changeTimes')}</Button> : null}
      </PageHeading>
      <LoadState status={status} />
      {status === 'ready' && !active ? <EmptyState>{t('noTimesYet')}</EmptyState> : null}
      {active ? (
        <>
          <Card>
            <CardTitle note={text.date(active.dateKey)}>{t('currentTimes')}</CardTitle>
            <Facts items={PRAYERS.map((key) => ({ label: prayers(key), value: <bdi className="text-lg tabular-nums">{formatPrayerTime(active[key] as string, text.locale) || '-'}</bdi> }))} />
            {active.notes ? <p className="mt-4 whitespace-pre-wrap text-sm leading-6">{String(active.notes)}</p> : null}
          </Card>
          <Card>
            <CardTitle note={t('savedTimetablesNote')}>{t('savedTimetables')}</CardTitle>
            <ul className="max-h-96 divide-y divide-line overflow-y-auto">
              {records.map((record) => (
                <li key={String(record._id)} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <span><strong className="font-semibold">{text.date(record.dateKey)}</strong><span className="ms-3 text-soft">{prayers('fajr')}: <bdi>{formatPrayerTime(record.fajr as string, text.locale) || '-'}</bdi></span></span>
                  <span className="flex gap-2">
                    <RecordActions
                      onEdit={allowed('edit') ? () => setEditing(record) : undefined}
                      onDelete={allowed('delete') ? () => ask({ id: String(record._id), label: getRecordLabel(record), count: 1 }) : undefined}
                    />
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </>
      ) : null}
      {editing ? <RecordFormDialog title={t('changeTimes')} description={t('changeTimesNote')} fields={resource.fields} record={editing} onSave={(values) => save(values, editing._id)} onClose={() => setEditing(null)} /> : null}
      {dialog}
    </div>
  );
}
