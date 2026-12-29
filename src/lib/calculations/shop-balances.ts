import { getPeriodRank } from './dates';
import { sumBy, toAmount } from './money';

type ShopIdentity = { shopName?: unknown; ownerName?: unknown };
type ShopMonth = ShopIdentity & { month?: unknown; year?: unknown };

/** A shop and its tenant together: a new tenant in the same shop has a separate account. */
export function getShopKey(record: ShopIdentity | null | undefined): string {
  if (!record || typeof record !== 'object') return '';
  return [record.shopName, record.ownerName].map((part) => String(part ?? '').trim()).filter(Boolean).join('|');
}

/** The newest month for each shop and tenant. */
export function getLatestRecordPerShop<T extends ShopMonth>(records: readonly T[]): T[] {
  const latest = new Map<string, T>();
  for (const record of records) {
    const key = getShopKey(record);
    if (!key) continue;
    const current = latest.get(key);
    if (!current || getPeriodRank(record) > getPeriodRank(current)) latest.set(key, record);
  }
  return Array.from(latest.values());
}

/**
 * debtAmount is a running balance, not a monthly amount, so adding every row
 * would count the same debt several times. Only each shop's newest row counts.
 */
export function sumLatestBalances(records: readonly (ShopMonth & { debtAmount?: unknown })[]): number {
  return sumBy(getLatestRecordPerShop(records), 'debtAmount');
}

export type ShopBalances<T> = {
  /** Owed by all shops, from each shop's newest entry up to the month. */
  total: number;
  /** The part of `total` owed by shops that have since been vacated. */
  vacated: number;
  /** Paid in advance by other shops. It is not taken off `total`: one tenant's credit does not pay another's debt. */
  credit: number;
  /** Shops still rented, with an earlier entry but none for this month. Their last balance is in `total`. */
  withoutEntry: T[];
};

/** What all shops owed at the end of a month. Without a month: what they owe now. */
export function getShopBalances<T extends ShopMonth & { debtAmount?: unknown; creditAmount?: unknown; vacated?: unknown }>(
  records: readonly T[],
  period?: { month: number; year: number }
): ShopBalances<T> {
  const vacatedShops = new Set(getLatestRecordPerShop(records).filter((record) => record.vacated).map(getShopKey));
  const latest = getLatestRecordPerShop(period ? records.filter((record) => getPeriodRank(record) <= getPeriodRank(period)) : records);
  const isVacated = (record: T) => vacatedShops.has(getShopKey(record));
  return {
    total: sumBy(latest, 'debtAmount'),
    vacated: sumBy(latest.filter(isVacated), 'debtAmount'),
    credit: sumBy(latest, 'creditAmount'),
    withoutEntry: period ? latest.filter((record) => !isVacated(record) && getPeriodRank(record) < getPeriodRank(period)) : []
  };
}

/** Red: more than one month's rent is owed. Green: nothing owed. Amber: in between. */
export function getBalanceLevel(balance: unknown, monthlyRent: unknown): 'green' | 'amber' | 'red' {
  const owed = toAmount(balance);
  const rent = toAmount(monthlyRent);
  if (owed <= 0) return 'green';
  return rent > 0 && owed > rent ? 'red' : 'amber';
}

/**
 * Shops that owe nothing, by the newest entry of each shop up to the month.
 * Every shop counts once, however many months or tenants it has had.
 */
export function countClearShops(records: readonly (ShopMonth & { debtAmount?: unknown })[], period?: { month: number; year: number }): number {
  const newest = new Map<string, { rank: number; isClear: boolean }>();
  for (const record of records) {
    const shop = String(record.shopName ?? '').trim();
    const rank = getPeriodRank(record);
    if (!shop || (period && rank > getPeriodRank(period))) continue;
    const isClear = toAmount(record.debtAmount) <= 0;
    const known = newest.get(shop);
    if (!known || rank > known.rank) newest.set(shop, { rank, isClear });
    // Two tenants in the same month: clear only when neither owes anything.
    else if (rank === known.rank) known.isClear &&= isClear;
  }
  return Array.from(newest.values()).filter((shop) => shop.isClear).length;
}
