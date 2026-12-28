import { getShopRentPeriod, isInPeriod, type Period } from './dates';
import { sumAmounts, sumBy } from './money';

type Dated = { month?: unknown; year?: unknown };

/**
 * The site's headline "Income" for a month: donations of that month plus the
 * shop rent collected in it, which is the rent of the month before. Entries in
 * Income Records are listed separately and are not part of it.
 */
export function getMonthlyIncome(period: Period, donations: readonly Dated[], shopRecords: readonly Dated[]) {
  const shopPeriod = getShopRentPeriod(period);
  const donationsReceived = sumAmounts(donations.filter((record) => isInPeriod(record, period)));
  const shopReceived = sumBy(shopRecords.filter((record) => isInPeriod(record, shopPeriod)), 'paymentAmount');
  return { shopPeriod, donationsReceived, shopReceived, total: donationsReceived + shopReceived };
}

/** Exactly the twelve monthly figures added up, so the yearly number can never disagree with the monthly ones. */
export function getYearlyIncome(year: number, donations: readonly Dated[], shopRecords: readonly Dated[]): number {
  let total = 0;
  for (let month = 1; month <= 12; month += 1) {
    total += getMonthlyIncome({ month, year }, donations, shopRecords).total;
  }
  return total;
}
