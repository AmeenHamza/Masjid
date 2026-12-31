'use client';

import { useWatch } from 'react-hook-form';
import { RecordField } from '@/features/admin/components/record-field';
import type { FormBody } from '@/features/admin/components/record-form';
import { getFieldsOf } from '@/features/admin/resource-config';
import { NoticeFields } from '@/features/announcements/components/notice-fields';
import { NoticePreview } from '@/features/announcements/components/notice-preview';
import { IMPORTANT, NOTICE_LANGUAGES, NOTICE_PARTS, partField } from '@/features/announcements/notice';

const NOTICE_FIELDS = new Set<string>(NOTICE_PARTS.flatMap(({ name }) => NOTICE_LANGUAGES.map((language) => partField(name, language))));

/** The fields of the chosen style. An important notice is written part by part, beside a picture of the result. */
export const AnnouncementFields: FormBody = ({ fields, form, getError }) => {
  const style = useWatch({ control: form.control, name: 'style' });
  const isImportant = style === IMPORTANT;
  const shown = getFieldsOf(fields, { style }).filter(({ name }) => !(isImportant && NOTICE_FIELDS.has(name)));

  return (
    <>
      {shown.map((field) => <RecordField key={field.name} field={field} form={form} error={getError(field.name)} />)}
      {isImportant ? (
        <div data-needs-room className="grid gap-6 border-t border-line pt-4 sm:col-span-2 lg:grid-cols-[minmax(0,1fr)_22.5rem]">
          <NoticeFields form={form} getError={getError} />
          <NoticePreview control={form.control} />
        </div>
      ) : null}
    </>
  );
};
