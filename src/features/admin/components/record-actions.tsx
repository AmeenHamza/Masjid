'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

type Props = { onView?: () => void; onEdit?: () => void; onDelete?: () => void };

/** What can be done with one record. An action that is not allowed is left out. */
export function RecordActions({ onView, onEdit, onDelete }: Props) {
  const t = useTranslations('admin');
  const common = useTranslations('common');
  return (
    <>
      {onView ? <Button variant="outline" size="sm" className="max-md:min-h-11" onClick={onView}>{t('viewDetails')}</Button> : null}
      {onEdit ? <Button variant="outline" size="sm" className="max-md:min-h-11" onClick={onEdit}>{common('edit')}</Button> : null}
      {onDelete ? <Button variant="outline" size="sm" className="text-danger max-md:min-h-11" onClick={onDelete}>{common('delete')}</Button> : null}
    </>
  );
}
