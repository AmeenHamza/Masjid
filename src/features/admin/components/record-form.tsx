'use client';

import { useMemo, useState, type ComponentType } from 'react';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/feedback';
import { RecordField } from '@/features/admin/components/record-field';
import type { SaveProblem } from '@/features/admin/hooks/use-save';
import { toFormValues, type AdminRecord } from '@/features/admin/record';
import type { FieldConfig } from '@/features/admin/resource-config';

/** For a section whose fields need more than one below the other. */
export type FormBody = ComponentType<{ fields: FieldConfig[]; form: UseFormReturn<AdminRecord>; getError: (name: string) => string | undefined }>;

type Props = {
  fields: FieldConfig[];
  record: AdminRecord;
  onSave: (values: AdminRecord) => Promise<SaveProblem | null>;
  onCancel?: () => void;
  Body?: FormBody;
};

/** Give it another `key` for another record: it reads the record once. */
export function RecordForm({ fields, record, onSave, onCancel, Body }: Props) {
  const t = useTranslations('admin');
  const common = useTranslations('common');
  const defaultValues = useMemo(() => toFormValues(fields, record), [fields, record]);
  const form = useForm<AdminRecord>({ defaultValues });
  const [problem, setProblem] = useState('');
  const { errors, isSubmitting } = form.formState;

  function getError(name: string) {
    const type = errors[name]?.type;
    return type ? t(type === 'required' ? 'fieldRequired' : 'fieldInvalid') : undefined;
  }

  const submit = form.handleSubmit(async (values) => {
    setProblem('');
    const result = await onSave(values);
    if (!result) return;
    setProblem(result.message);
    result.invalidFields.forEach((name, index) => form.setError(name, { type: 'server' }, { shouldFocus: index === 0 }));
  });

  return (
    <form noValidate onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      {Body ? <Body fields={fields} form={form} getError={getError} /> : fields.map((field) => <RecordField key={field.name} field={field} form={form} error={getError(field.name)} />)}
      {problem ? <Notice tone="danger" className="sm:col-span-2">{problem}</Notice> : null}
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <Button type="submit" busy={isSubmitting}>{isSubmitting ? t('saving') : common('save')}</Button>
        {onCancel ? <Button variant="outline" onClick={onCancel} disabled={isSubmitting}>{common('cancel')}</Button> : null}
      </div>
    </form>
  );
}
