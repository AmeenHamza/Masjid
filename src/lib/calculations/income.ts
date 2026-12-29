import { getNextPeriod, getPreviousPeriod, type Period } from './dates';
import { sumAmounts, sumBy } from './money';

type Dated = { month?: unknown; year?: unknown };
/** Donations, shop records and Income Records are separate collections, so no record can be in two of the parts. */
export type IncomeRecords = { donations: readonly Dated[]; shopRecords: readonly Dated[]; otherIncome: readonly Dated[] };
export type Income = { donations: number; shopRent: number; other: number; total: number };

/**
 * The one calculation of income, for every page and report: donations, shop
 * rent and other income (Income Records). Rent of a month is collected in the
 * month after it and counts there: the income of January holds the rent of
 * December. A month or year of 0 means all of them.
 */
export function getIncome({ month, year }: Period, { donations, shopRecords, otherIncome }: IncomeRecords): Income {
  // Only real months count, so that a year is always its twelve months added up.
  const isIn = (period: Period) => period.month >= 1 && period.month <= 12 && (!month || period.month === month) && (!year || period.year === year);
  const periodOf = (record: Dated): Period => ({ month: Number(record.month), year: Number(record.year) });
  const received = (records: readonly Dated[]) => sumAmounts(records.filter((record) => isIn(periodOf(record))));

  const parts = {
    donations: received(donations),
    shopRent: sumBy(shopRecords.filter((record) => isIn(getNextPeriod(periodOf(record)))), 'paymentAmount'),
    other: received(otherIncome)
  };
  return { ...parts, total: parts.donations + parts.shopRent + parts.other };
}

/** The first and the last month whose rent is in the income of a year. */
export const getRentMonthsOfYear = (year: number): [Period, Period] => [getPreviousPeriod({ month: 1, year }), { month: 11, year }];
