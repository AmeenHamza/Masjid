import { useMemo } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { adminLinks } from '@/features/admin/components/admin-links';
import { HIDDEN_KEYS, isMoneyField, type AdminRecord } from '@/features/admin/record';
import type { FieldConfig, ResourceConfig } from '@/features/admin/resource-config';
import type { Locale } from '@/i18n/config';
import { formatCurrency, formatDate, formatMonthName } from '@/lib/calculations';

const isEmpty = (value: unknown) => value === null || value === undefined || value === '';

/** Turns the names and values of the database into words of the chosen language. */
export function useRecordText() {
  const locale = useLocale() as Locale;
  const tFields = useTranslations('fields');
  const tOptions = useTranslations('options');
  const tAdmin = useTranslations('admin');

  return useMemo(() => {
    const money = (value: unknown) => formatCurrency(Number(value ?? 0), 'PKR', locale);
    const date = (value: unknown) => formatDate(value, locale === 'ur' ? { locale: 'ur-PK' } : {});
    const month = (value: unknown) => (Number(value) >= 1 && Number(value) <= 12 ? formatMonthName(Number(value), locale) : '-');
    const option = (value: string) => (tOptions.has(value) ? tOptions(value) : value);
    const label = (field: Pick<FieldConfig, 'name' | 'label'>) => (locale === 'ur' && tFields.has(field.name) ? tFields(field.name) : field.label);
    const value = (name: string, raw: unknown, type?: FieldConfig['type']): string => {
      if (typeof raw === 'boolean' || type === 'checkbox') return option(raw ? 'yes' : 'no');
      if (isEmpty(raw)) return '-';
      if (type === 'date') return date(raw);
      if (isMoneyField(name)) return money(raw);
      if (name === 'month') return month(raw);
      return type === 'select' || name === 'type' || name === 'role' ? option(String(raw)) : String(raw);
    };

    /** Every field of a record, also those its form does not offer. */
    const details = (record: AdminRecord, fields: FieldConfig[]) => {
      const known = fields.map((field) => ({ name: field.name, label: label(field), value: value(field.name, record[field.name], field.type) }));
      const names = new Set(fields.map((field) => field.name));
      const others = Object.keys(record)
        .filter((name) => !names.has(name) && !HIDDEN_KEYS.has(name) && typeof record[name] !== 'object' && !isEmpty(record[name]))
        .map((name) => ({ name, label: tFields.has(name) ? tFields(name) : name, value: value(name, record[name]) }));
      return [...known, ...others];
    };

    /** The same name as in the menu. */
    const title = (resource: Pick<ResourceConfig, 'key' | 'title'>) => {
      const link = adminLinks.find(({ href }) => href === `/admin/${resource.key}`);
      return link ? tAdmin(link.key) : resource.title;
    };

    return { locale, money, date, month, option, label, value, details, title };
  }, [locale, tAdmin, tFields, tOptions]);
}

export type RecordText = ReturnType<typeof useRecordText>;
