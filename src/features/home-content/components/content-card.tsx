'use client';

import { useTranslations } from 'next-intl';
import { Card, CardTitle } from '@/components/ui/card';
import { LoadState } from '@/features/admin/components/load-state';
import { RecordFacts } from '@/features/admin/components/record-facts';
import { RecordForm } from '@/features/admin/components/record-form';
import { useData } from '@/features/admin/hooks/use-data';
import { useSave } from '@/features/admin/hooks/use-save';
import type { AdminRecord } from '@/features/admin/record';
import { CONTENT_FIELDS } from '@/features/home-content/parts';

export const CONTENT_API = '/api/admin/home-content';

/** The form of one part of the Home page, or only its values for somebody who may not change them. */
export function ContentCard({ part, canEdit }: { part: keyof typeof CONTENT_FIELDS; canEdit: boolean }) {
  const t = useTranslations('homeContent');
  const { data, status, reload } = useData<{ values: AdminRecord }>(`${CONTENT_API}/${part}`);
  const fields = CONTENT_FIELDS[part];
  const save = useSave(CONTENT_API, fields, reload);

  return (
    <Card>
      <CardTitle note={t(`${part}.note`)}>{t(`${part}.title`)}</CardTitle>
      <LoadState status={status} />
      {data && canEdit ? <RecordForm fields={fields} record={data.values} onSave={(values) => save(values, part)} /> : null}
      {data && !canEdit ? <RecordFacts record={data.values} fields={fields} /> : null}
    </Card>
  );
}
