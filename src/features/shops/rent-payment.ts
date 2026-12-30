import type { AdminRecord } from '@/features/admin/record';
import { getCurrentPeriod, getLatestRecordPerShop, getNextPeriod, getOpeningBalance, getPeriodRank, getShopKey, getTodayKey, isInPeriod, splitBalance, toDateKey, type Period } from '@/lib/calculations';

export type RentPayment = { shopKey: string; month: number; year: number; date: string; previousBalance: string; paymentAmount: string; note: string };

export const getShopMonths = (records: AdminRecord[], shopKey: string) => records.filter((record) => getShopKey(record) === shopKey);

/** The payment form for a shop: the month after its newest entry, with the balance brought in. */
export function startPayment(records: AdminRecord[], shopKey = ''): RentPayment {
  const newest = getLatestRecordPerShop(getShopMonths(records, shopKey))[0];
  const current = getCurrentPeriod();
  const period = newest ? getNextPeriod({ month: Number(newest.month || current.month), year: Number(newest.year || current.year) }) : current;
  return { shopKey, ...period, date: getTodayKey(), previousBalance: newest ? String(newest.debtAmount ?? 0) : '', paymentAmount: '', note: '' };
}

/** The payment form for correcting a month that is already recorded. */
export function correctPayment(record: AdminRecord): RentPayment {
  const current = getCurrentPeriod();
  return {
    shopKey: getShopKey(record),
    month: Number(record.month) || current.month,
    year: Number(record.year) || current.year,
    date: toDateKey(record.date || record.buyDate) ?? getTodayKey(),
    previousBalance: String(record.previousBalance ?? 0),
    paymentAmount: String(record.paymentAmount ?? 0),
    note: String(record.note ?? '')
  };
}

/** The balance brought in belongs to the chosen month: an earlier month must not carry in what is owed today. */
export function getBalanceBroughtIn(records: AdminRecord[], shopKey: string, period: Period): string {
  const months = getShopMonths(records, shopKey);
  const saved = months.find((record) => isInPeriod(record, period));
  return String(saved?.previousBalance ?? Math.max(0, getOpeningBalance(months, period)));
}

/** What the tenant paid in advance before the chosen month. The server takes the same amount off. */
export const getCreditBroughtIn = (records: AdminRecord[], shopKey: string, period: Period) => splitBalance(getOpeningBalance(getShopMonths(records, shopKey), period)).previousCredit;

/** The entry whose rent applies to a month: that month's own, else the newest one before it. */
export function getRentRecord(records: AdminRecord[], shopKey: string, period: Period): AdminRecord | undefined {
  const months = getShopMonths(records, shopKey);
  const upToMonth = months.filter((record) => getPeriodRank(record) <= getPeriodRank(period));
  return getLatestRecordPerShop(upToMonth)[0] ?? getLatestRecordPerShop(months)[0];
}

/** What the server needs. It works out the balance and status itself, and updates the later months. */
export function toRentRequest(payment: RentPayment, shop: AdminRecord) {
  return {
    shopName: String(shop.shopName || ''),
    ownerName: String(shop.ownerName || ''),
    buyDate: String(shop.buyDate ?? shop.date ?? getTodayKey()),
    // The rent of the month being saved: correcting an old month after an increase must keep the old rent.
    monthlyRent: Number(shop.monthlyRent || 0),
    month: payment.month,
    year: payment.year,
    previousBalance: Number(payment.previousBalance || 0),
    paymentAmount: Math.max(0, Number(payment.paymentAmount || 0)),
    date: payment.date,
    note: payment.note.trim() || String(shop.note ?? '')
  };
}
