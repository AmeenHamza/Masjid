import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import type { Column } from '@/features/admin/components/data-table';
import { MediaThumbnail } from '@/features/media/media-thumbnail';
import { getMedia, getMediaTitle } from '@/features/media/record-media';
import { useRecordText } from '@/features/admin/hooks/use-record-text';
import { isMoneyField, type AdminRecord } from '@/features/admin/record';
import type { FieldConfig } from '@/features/admin/resource-config';

/** One column for each field of a section, in the order of its form. */
export function useColumns(fields: FieldConfig[]): Column[] {
  const text = useRecordText();
  const t = useTranslations('admin');

  return useMemo(() => fields.map((field): Column => {
    const showMedia = (record: AdminRecord) => <MediaThumbnail media={getMedia(record, field.name)} title={getMediaTitle(record)} />;
    const showLink = (record: AdminRecord) => {
      const address = String(record[field.name] ?? '');
      return address ? <a href={address} target="_blank" rel="noreferrer" className="inline-flex min-h-11 min-w-11 items-center text-brand underline underline-offset-4">{t('openFile')}</a> : '-';
    };
    return {
      key: field.name,
      label: text.label(field),
      text: (record) => text.value(field.name, record[field.name], field.type),
      isDetail: field.isDetail,
      show: field.type === 'media-upload' ? showMedia : field.type === 'url' ? showLink : undefined,
      isNumber: field.type === 'number' && (isMoneyField(field.name) || field.name === 'membersCount' || field.name === 'quantity')
    };
  }), [fields, text, t]);
}
