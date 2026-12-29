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
import type { FieldConfig, ResourceConfig } from '@/features/admin/resource-config';
import { useData } from '@/features/admin/hooks/use-data';
import { useCan, useSession } from '@/features/auth/components/session-context';
import { MAGHRIB_API, MaghribCard, type MaghribState } from '@/features/prayer-times/components/maghrib-card';
import { formatPrayerTime } from '@/features/prayer-times/prayer-activity';

const MAGHRIB_FIELD: FieldConfig = { name: 'maghrib', label: 'Maghrib', type: 'time', required: true };
const PRAYERS = ['fajr', 'zohar', 'asr', 'maghrib', 'isha', 'juma'] as const;

export default function PrayerTimesPage({ resource }: { resource: ResourceConfig }) {
  const t = useTranslations('admin');
  const prayers = useTranslations('prayers');
  const text = useRecordText();
  const allowed = useCan(resource.key);
  const { isSuper } = useSession();
  const { records, status: recordsStatus, reload: reloadRecords } = useRecords(resource.apiPath);
  const { data: maghrib, status: maghribStatus, reload: reloadMaghrib } = useData<MaghribState>(MAGHRIB_API);
  const reload = async () => { await Promise.all([reloadRecords(), reloadMaghrib()]); };
  const status = recordsStatus === 'ready' ? maghribStatus : recordsStatus;
  // While Maghrib follows the sun, there is nothing to type in for it.
  const isAutomatic = maghrib?.rule.mode === 'automatic';
  const fields = maghrib && !isAutomatic ? resource.fields.flatMap((field) => (field.name === 'isha' ? [MAGHRIB_FIELD, field] : [field])) : resource.fields;
  const save = useSave(resource.apiPath, fields, reload);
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
      {active && maghrib ? (
        <>
          <Card>
            <CardTitle note={text.date(active.dateKey)}>{t('currentTimes')}</CardTitle>
            <Facts items={PRAYERS.map((key) => ({ label: key === 'maghrib' && isAutomatic ? t('maghribAutomatic') : prayers(key), value: <bdi className="text-lg tabular-nums">{formatPrayerTime(key === 'maghrib' ? maghrib.time : active[key] as string, text.locale) || '-'}</bdi> }))} />
            <p className="mt-4 text-sm text-soft">{t(isAutomatic ? 'maghribIsAutomatic' : 'maghribIsManual')}</p>
            {active.notes ? <p className="mt-4 whitespace-pre-wrap text-sm">{String(active.notes)}</p> : null}
          </Card>
          {isSuper ? <MaghribCard key={JSON.stringify(maghrib)} state={maghrib} onSaved={reload} /> : null}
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
      {editing ? <RecordFormDialog title={t('changeTimes')} description={t('changeTimesNote')} fields={fields} record={editing} onSave={(values) => save(values, editing._id)} onClose={() => setEditing(null)} /> : null}
      {dialog}
    </div>
  );
}
