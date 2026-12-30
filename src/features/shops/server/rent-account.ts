import 'server-only';
import type { ClientSession } from 'mongoose';
import { recordHistory, type AdminActor } from '@/features/history/server/audit';
import { ShopRecord } from '@/features/shops/models/ShopRecord';
import { carryBalancesForward, getClosingBalance, getPeriodRank, toAmount, toDateKey, type RecalculatedMonth, type RentMonth } from '@/lib/calculations';

export type StoredShopRecord = Record<string, unknown> & { _id: unknown; month?: unknown; year?: unknown };

const periodKey = (record: { month?: unknown; year?: unknown }) => `${Number(record.year)}-${String(Number(record.month)).padStart(2, '0')}`;
export const periodText = (record: { month: number; year: number }) => `${record.month}/${record.year}`;

function sameShopQuery(shopName: unknown, ownerName: unknown) {
  const exactly = (value: unknown) => ({
    $regex: `^${String(value ?? '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
    $options: 'i'
  });
  return { shopName: exactly(shopName), ownerName: exactly(ownerName) };
}

export async function loadAccount(shopName: unknown, ownerName: unknown, session?: ClientSession) {
  return await ShopRecord.find(sameShopQuery(shopName, ownerName))
    .sort({ year: 1, month: 1, createdAt: 1 })
    .session(session ?? null)
    .lean() as unknown as StoredShopRecord[];
}

export function toRentMonth(record: Record<string, unknown>): RentMonth {
  return {
    id: String(record._id),
    month: Number(record.month),
    year: Number(record.year),
    monthlyRent: toAmount(record.monthlyRent),
    paymentAmount: toAmount(record.paymentAmount),
    debtAmount: toAmount(record.debtAmount),
    previousBalance: record.previousBalance === undefined || record.previousBalance === null ? undefined : toAmount(record.previousBalance),
    previousCredit: toAmount(record.previousCredit),
    creditAmount: toAmount(record.creditAmount)
  };
}

function toHistoryEntry(record: Record<string, unknown>) {
  return {
    month: Number(record.month),
    year: Number(record.year),
    rentAmount: toAmount(record.monthlyRent),
    previousBalance: toAmount(record.previousBalance),
    paidAmount: toAmount(record.paymentAmount),
    remainingBalance: toAmount(record.debtAmount),
    creditAmount: toAmount(record.creditAmount),
    status: String(record.paymentStatus ?? 'Due'),
    paymentDate: String(record.date ?? toDateKey(record.buyDate) ?? '')
  };
}

export function buildHistory(earlier: Array<Record<string, unknown>>, current: Record<string, unknown>) {
  return Object.fromEntries([...earlier, current].map((record) => [periodKey(record), toHistoryEntry(record)]));
}

export async function generateSerialNumber(session?: ClientSession) {
  const last = await ShopRecord
    .findOne({ serialNumber: { $exists: true, $ne: null } })
    .setOptions({ withDeleted: true })
    .sort({ createdAt: -1 })
    .session(session ?? null)
    .lean<{ serialNumber?: string } | null>();

  const match = last?.serialNumber ? /(\d+)$/.exec(last.serialNumber) : null;
  let next = match ? parseInt(match[1], 10) + 1 : 1;
  const format = (value: number) => `SR-${String(value).padStart(6, '0')}`;
  // Skip numbers already in use. Deleted records keep theirs, so they can be restored.
  while (await ShopRecord.exists({ serialNumber: format(next) }).setOptions({ withDeleted: true }).session(session ?? null)) next += 1;
  return format(next);
}

/** Writes the later months changed by a correction, and describes what happened for the admin. */
export async function saveCarriedBalances(
  openings: ReadonlyMap<string, number>,
  after: StoredShopRecord[],
  admin: AdminActor,
  session?: ClientSession,
  changedId?: string
) {
  const { changes, stoppedAt } = carryBalancesForward(openings, after.map(toRentMonth), changedId);

  const changeById = new Map<string, RecalculatedMonth>(changes.map((change) => [change.id, change]));
  const current = after.map((record) => {
    const change = changeById.get(String(record._id));
    return change ? { ...record, ...pickBalances(change) } : record;
  });

  if (changes.length > 0) {
    await ShopRecord.bulkWrite(
      changes.map((change) => {
        const record = current.find((entry) => String(entry._id) === change.id) as StoredShopRecord;
        const earlier = current.filter((entry) => getPeriodRank(entry) < getPeriodRank(change));
        return {
          updateOne: {
            filter: { _id: record._id },
            update: {
              $set: { ...pickBalances(change), rentHistory: buildHistory(earlier, record) }
            }
          }
        };
      }) as Parameters<typeof ShopRecord.bulkWrite>[0],
      { session }
    );
    await recordHistory(
      changes.map((change) => ({
        action: 'recalculate' as const,
        resource: 'shop-records',
        before: after.find((entry) => String(entry._id) === change.id),
        after: current.find((entry) => String(entry._id) === change.id)
      })),
      admin,
      session
    );
  }

  const notices: string[] = [];
  if (stoppedAt) {
    notices.push(`${periodText(stoppedAt)}: its previous balance does not match the month before it, so it and the months after it were not changed. Please check it.`);
  }

  return {
    recalculated: changes
      .filter((change) => change.oldClosing !== getClosingBalance(change))
      .map((change) => ({ month: change.month, year: change.year, oldBalance: change.oldClosing, newBalance: getClosingBalance(change) })),
    notices
  };
}

/** The parts of a month that follow from its rent, its payment and the month before it. */
export const pickBalances = ({ previousBalance, previousCredit, debtAmount, creditAmount, paymentStatus }: Pick<RecalculatedMonth, 'previousBalance' | 'previousCredit' | 'debtAmount' | 'creditAmount' | 'paymentStatus'>) =>
  ({ previousBalance, previousCredit, debtAmount, creditAmount, paymentStatus });

/** The same account with one month replaced or added. */
export function withMonth(records: StoredShopRecord[], changed: StoredShopRecord) {
  return [...records.filter((record) => String(record._id) !== String(changed._id)), changed];
}
