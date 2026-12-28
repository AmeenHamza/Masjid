'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Field, Select } from '@/components/ui/control';
import { useRecordText } from '@/features/admin/hooks/use-record-text';
import type { AdminRecord } from '@/features/admin/record';
import { getCurrentPeriod } from '@/lib/calculations';

export type Filters = Record<string, string>;

const MONTHS = Array.from({ length: 12 }, (_, index) => String(index + 1));

/** The years that have records, and this year. */
function listYears(records: AdminRecord[]): string[] {
  const years = records.map((record) => Number(record.year)).filter((year) => Number.isInteger(year) && year > 0);
  return [...new Set([getCurrentPeriod().year, ...years])].sort((a, b) => b - a).map(String);
}

export function isInFilters(record: AdminRecord, filters: Filters): boolean {
  return Object.entries(filters).every(([name, wanted]) => !wanted || String(record[name] ?? '').trim() === wanted);
}

export const getFilterPeriod = (filters: Filters) => ({ month: Number(filters.month ?? 0), year: Number(filters.year ?? 0) });

type Props = {
  /** Every record, so that the years on offer are complete. */
  records: AdminRecord[];
  value: Filters;
  onChange: (filters: Filters) => void;
  /** Besides month and year. */
  lists?: Array<{ name: string; label: string; all: string; options: string[] }>;
  withPeriod?: boolean;
  children?: ReactNode;
};

/** Chooses which records are listed and go into the report. An empty choice means all. */
export function RecordFilters({ records, value, onChange, lists = [], withPeriod = true, children }: Props) {
  const t = useTranslations('admin');
  const common = useTranslations('common');
  const text = useRecordText();
  const choices = [
    ...lists.map((list) => ({ ...list, options: list.options.map((option) => ({ value: option, label: text.option(option) })) })),
    ...(withPeriod ? [
      { name: 'month', label: common('month'), all: t('allMonths'), options: MONTHS.map((month) => ({ value: month, label: text.month(month) })) },
      { name: 'year', label: common('year'), all: t('allYears'), options: listYears(records).map((year) => ({ value: year, label: year })) }
    ] : [])
  ];

  return (
    <div className="flex flex-wrap items-end gap-3">
      {choices.map((choice) => (
        <Field key={choice.name} label={choice.label} className="min-w-32 flex-1 sm:flex-none">
          <Select name={`filter-${choice.name}`} value={value[choice.name] ?? ''} onChange={(event) => onChange({ ...value, [choice.name]: event.target.value })}>
            <option value="">{choice.all}</option>
            {choice.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </Select>
        </Field>
      ))}
      {Object.values(value).some(Boolean) ? <Button variant="outline" onClick={() => onChange({})}>{t('clearFilter')}</Button> : null}
      {children}
    </div>
  );
}
