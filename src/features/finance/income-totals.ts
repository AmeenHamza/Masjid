import type { ReportTotal } from '@/features/reports/monthly-report-pdf';
import { buildPeriodLabel, formatPeriod, getMonthName, getPreviousPeriod, getRentMonthsOfYear, type Income, type Period } from '@/lib/calculations';

/** English, for the PDF. */
function getRentLabel({ month, year }: Period): string {
  if (month && year) return formatPeriod(getPreviousPeriod({ month, year }));
  if (year) return getRentMonthsOfYear(year).map((period) => formatPeriod(period)).join(' to ');
  return month ? getMonthName(getPreviousPeriod({ month, year: 1 }).month) : 'All Records';
}

/** The lines under the list of an income report: the listed records first, then everything the masjid received. */
export function buildIncomeTotals(listed: number, period: Period, income: Income | null): ReportTotal[] {
  const label = buildPeriodLabel(period.month, period.year);
  return [
    { label: 'Total of the records listed', value: listed },
    ...(income ? [
      { label: `Donations (${label})`, value: income.donations },
      { label: `Shop rent (${getRentLabel(period)})`, value: income.shopRent },
      { label: `Other income (${label})`, value: income.other },
      { label: `Total income (${label})`, value: income.total }
    ] : [])
  ];
}
