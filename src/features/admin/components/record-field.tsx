'use client';

import type { UseFormReturn } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/control';
import { MediaField } from '@/features/admin/components/media-field';
import { useRecordText } from '@/features/admin/hooks/use-record-text';
import type { AdminRecord } from '@/features/admin/record';
import type { FieldConfig } from '@/features/admin/resource-config';
import { formatMonthName } from '@/lib/calculations';

type Props = { field: FieldConfig; form: UseFormReturn<AdminRecord>; error?: string };

const INPUT_TYPES: Partial<Record<FieldConfig['type'], string>> = { number: 'number', date: 'date', time: 'time', url: 'url' };
const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

/** The right control for one field of a record. */
export function RecordField({ field, form, error }: Props) {
  const text = useRecordText();
  const t = useTranslations('admin');
  const label = text.label(field);
  const control = {
    ...form.register(field.name, { required: field.required, validate: (value) => field.type !== 'number' || value === '' || Number.isFinite(Number(value)) }),
    'aria-invalid': Boolean(error)
  };

  if (field.type === 'checkbox') return <Checkbox label={label} className="sm:col-span-2" {...control} />;
  if (field.type === 'media-upload') return <MediaField field={field} label={label} form={form} error={error} />;

  if (field.type === 'textarea') {
    return <Field label={label} error={error} className="sm:col-span-2"><Textarea {...control} /></Field>;
  }

  if (field.type === 'select' || field.name === 'month') {
    const options = field.options?.map((value) => ({ value, label: text.option(value) })) ?? MONTHS.map((month) => ({ value: month, label: formatMonthName(month, text.locale) }));
    return (
      <Field label={label} error={error}>
        <Select {...control}>
          <option value="">{t('choose')}</option>
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </Select>
      </Field>
    );
  }

  return (
    <Field label={label} error={error} className={field.isWide ? 'sm:col-span-2' : undefined}>
      <Input type={INPUT_TYPES[field.type] ?? 'text'} step={field.type === 'number' ? 'any' : undefined} inputMode={field.type === 'number' ? 'decimal' : undefined} dir={field.type === 'url' ? 'ltr' : 'auto'} {...control} />
    </Field>
  );
}
