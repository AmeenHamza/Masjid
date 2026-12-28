'use client';

import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/feedback';
import { RecordField } from '@/features/admin/components/record-field';
import type { SaveProblem } from '@/features/admin/hooks/use-save';
import { toFormValues, type AdminRecord } from '@/features/admin/record';
import type { FieldConfig } from '@/features/admin/resource-config';

type Props = {
  fields: FieldConfig[];
  record: AdminRecord;
  onSave: (values: AdminRecord) => Promise<SaveProblem | null>;
  onCancel?: () => void;
};

/** Give it another `key` for another record: it reads the record once. */
export function RecordForm({ fields, record, onSave, onCancel }: Props) {
  const t = useTranslations('admin');
  const common = useTranslations('common');
  const defaultValues = useMemo(() => toFormValues(fields, record), [fields, record]);
  const form = useForm<AdminRecord>({ defaultValues });
  const [problem, setProblem] = useState('');
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    setProblem('');
    const result = await onSave(values);
    if (!result) return;
    setProblem(result.message);
    result.invalidFields.forEach((name, index) => form.setError(name, { type: 'server' }, { shouldFocus: index === 0 }));
  });

  return (
    <form noValidate onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      {fields.map((field) => {
        const type = errors[field.name]?.type;
        return <RecordField key={field.name} field={field} form={form} error={type ? t(type === 'required' ? 'fieldRequired' : 'fieldInvalid') : undefined} />;
      })}
      {problem ? <Notice tone="danger" className="sm:col-span-2">{problem}</Notice> : null}
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <Button type="submit" busy={isSubmitting}>{isSubmitting ? t('saving') : common('save')}</Button>
        {onCancel ? <Button variant="outline" onClick={onCancel} disabled={isSubmitting}>{common('cancel')}</Button> : null}
      </div>
    </form>
  );
}
