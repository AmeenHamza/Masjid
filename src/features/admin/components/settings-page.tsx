'use client';

import { useTranslations } from 'next-intl';
import { Card } from '@/components/ui/card';
import { LoadState } from '@/features/admin/components/load-state';
import { PageHeading } from '@/features/admin/components/page-heading';
import { RecordFacts } from '@/features/admin/components/record-facts';
import { RecordForm } from '@/features/admin/components/record-form';
import { useRecordText } from '@/features/admin/hooks/use-record-text';
import { useRecords } from '@/features/admin/hooks/use-records';
import { useSave } from '@/features/admin/hooks/use-save';
import type { ResourceConfig } from '@/features/admin/resource-config';
import { useCan } from '@/features/auth/components/session-context';

/** One record for the whole site. The very first save creates it. */
export default function SettingsPage({ resource }: { resource: ResourceConfig }) {
  const t = useTranslations('admin');
  const text = useRecordText();
  const allowed = useCan(resource.key);
  const { records, status, reload } = useRecords(resource.apiPath);
  const save = useSave(resource.apiPath, resource.fields, reload);
  const settings = records[0] ?? {};

  return (
    <div className="space-y-4">
      <PageHeading title={text.title(resource)} description={t('about.settings')} />
      {status !== 'ready' ? <LoadState status={status} /> : (
        <Card>
          {allowed('edit')
            ? <RecordForm fields={resource.fields} record={settings} onSave={(values) => save(values, settings._id)} />
            : <RecordFacts record={settings} fields={resource.fields} />}
        </Card>
      )}
    </div>
  );
}
