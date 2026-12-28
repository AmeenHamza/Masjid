import 'server-only';
import { getTranslations } from 'next-intl/server';
import type { FilterField } from '@/features/records-pages/types';
import { formatCurrency, formatMonthName } from '@/lib/calculations';
import type { Locale } from '@/i18n/config';

export type StoredRow = Record<string, any>;

/** The texts and number formats shared by all records pages. */
export async function getPageTexts(locale: Locale) {
  const [t, common, nav, balances] = await Promise.all([
    getTranslations({ locale, namespace: 'pages' }),
    getTranslations({ locale, namespace: 'common' }),
    getTranslations({ locale, namespace: 'nav' }),
    getTranslations({ locale, namespace: 'shopBalances' })
  ]);
  const numbers = new Intl.NumberFormat(locale === 'ur' ? 'ur-PK' : 'en-PK');

  return {
    t, common, nav, balances,
    money: (value: unknown) => formatCurrency(Number(value || 0), 'PKR', locale),
    count: (value: number) => numbers.format(value),
    text: (value: unknown) => String(value || '-'),
    /** "8-2026" of older pages, written out: "August 2026". */
    period: (row: StoredRow) => (Number(row.month) && row.year ? `${formatMonthName(Number(row.month), locale)} ${row.year}` : String(row.year || '-')),
    months: (selected: number): FilterField => ({
      name: 'month',
      label: common('month'),
      value: String(selected),
      options: [{ value: '0', label: t('allMonths') }, ...Array.from({ length: 12 }, (_, index) => ({ value: String(index + 1), label: formatMonthName(index + 1, locale) }))]
    }),
    years: (selected: number, years: number[]): FilterField => ({
      name: 'year',
      label: common('year'),
      value: String(selected),
      options: [{ value: '0', label: t('allYears') }, ...withYear(years, selected).map((year) => ({ value: String(year), label: String(year) }))]
    }),
    choice: (name: string, label: string, allLabel: string, selected: string | undefined, values: string[]): FilterField => ({
      name,
      label,
      value: selected ?? '',
      options: [{ value: '', label: allLabel }, ...values.map((value) => ({ value, label: value }))]
    })
  };
}

/** Different years, the newest first, including the chosen one. */
function withYear(years: number[], selected: number) {
  return [...new Set(selected ? [...years, selected] : years)].filter((year) => Number.isInteger(year) && year > 0).sort((a, b) => b - a);
}

export const distinct = (rows: StoredRow[], key: string) => [...new Set(rows.map((row) => String(row[key] || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));

/** Exact match on a text filter; no filter matches everything. */
export const matches = (row: StoredRow, key: string, wanted: string | undefined) => !wanted || String(row[key] || '').trim() === wanted;

export const isInFilter = (row: { month?: unknown; year?: unknown }, month: number, year: number) =>
  (!month || Number(row.month) === month) && (!year || Number(row.year) === year);

export const toFileName = (...parts: string[]) => `${parts.join('-').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.pdf`;
