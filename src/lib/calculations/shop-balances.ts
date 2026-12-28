import { getPeriodRank } from './dates';
import { toAmount } from './money';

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
  return getLatestRecordPerShop(records).reduce((sum, record) => sum + toAmount(record.debtAmount), 0);
}

/** Red: more than one month's rent is owed. Green: nothing owed. Amber: in between. */
export function getBalanceLevel(balance: unknown, monthlyRent: unknown): 'green' | 'amber' | 'red' {
  const owed = toAmount(balance);
  const rent = toAmount(monthlyRent);
  if (owed <= 0) return 'green';
  return rent > 0 && owed > rent ? 'red' : 'amber';
}
