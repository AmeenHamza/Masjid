import 'server-only';
import type { ClientSession } from 'mongoose';
import { withTransaction } from '@/server/db/connect';
import { ShopRecord } from '@/features/shops/models/ShopRecord';
import {
  calculateRentMonth,
  carryBalancesForward,
  getOpeningBalance,
  getPeriodOf,
  getPeriodRank,
  getTodayKey,
  toAmount,
  toDateKey,
  type RecalculatedMonth,
  type RentMonth
} from '@/lib/calculations';

type StoredShopRecord = Record<string, unknown> & { _id: unknown; month?: unknown; year?: unknown };

export class RentError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
    this.name = 'RentError';
  }
}

export type RentSaveResult = {
  item: unknown;
  created: boolean;
  /** Later months whose balance changed because of this save. */
  recalculated: Array<{ month: number; year: number; oldBalance: number; newBalance: number }>;
  /** Things the admin should look at. */
  notices: string[];
};

/** Worked out by the server only; whatever a client sends for these is ignored. */
const DERIVED_FIELDS = ['debtAmount', 'paymentStatus', 'rentHistory', 'serialNumber'];
const BALANCE_FIELDS = ['monthlyRent', 'paymentAmount', 'previousBalance', 'month', 'year'];

const periodKey = (record: { month?: unknown; year?: unknown }) => `${Number(record.year)}-${String(Number(record.month)).padStart(2, '0')}`;
const periodText = (record: { month: number; year: number }) => `${record.month}/${record.year}`;

function sameShopQuery(shopName: unknown, ownerName: unknown) {
  const exactly = (value: unknown) => ({
    $regex: `^${String(value ?? '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
    $options: 'i'
  });
  return { shopName: exactly(shopName), ownerName: exactly(ownerName) };
}

async function loadAccount(shopName: unknown, ownerName: unknown, session?: ClientSession) {
  return await ShopRecord.find(sameShopQuery(shopName, ownerName))
    .sort({ year: 1, month: 1, createdAt: 1 })
    .session(session ?? null)
    .lean() as unknown as StoredShopRecord[];
}

function toRentMonth(record: Record<string, unknown>): RentMonth {
  return {
    id: String(record._id),
    month: Number(record.month),
    year: Number(record.year),
    monthlyRent: toAmount(record.monthlyRent),
    paymentAmount: toAmount(record.paymentAmount),
    debtAmount: toAmount(record.debtAmount),
    previousBalance: record.previousBalance === undefined || record.previousBalance === null ? undefined : toAmount(record.previousBalance)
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
    status: String(record.paymentStatus ?? 'Due'),
    paymentDate: String(record.date ?? toDateKey(record.buyDate) ?? '')
  };
}

function buildHistory(earlier: Array<Record<string, unknown>>, current: Record<string, unknown>) {
  return Object.fromEntries([...earlier, current].map((record) => [periodKey(record), toHistoryEntry(record)]));
}

async function generateSerialNumber(session?: ClientSession) {
  const last = await ShopRecord
    .findOne({ serialNumber: { $exists: true, $ne: null } })
    .sort({ createdAt: -1 })
    .session(session ?? null)
    .lean<{ serialNumber?: string } | null>();

  const match = last?.serialNumber ? /(\d+)$/.exec(last.serialNumber) : null;
  let next = match ? parseInt(match[1], 10) + 1 : 1;
  const format = (value: number) => `SR-${String(value).padStart(6, '0')}`;
  // Skip numbers already in use, e.g. after records were deleted.
  while (await ShopRecord.exists({ serialNumber: format(next) }).session(session ?? null)) next += 1;
  return format(next);
}

/** Writes the later months changed by a correction, and describes what happened for the admin. */
async function saveCarriedBalances(
  before: StoredShopRecord[],
  changed: StoredShopRecord,
  session?: ClientSession
) {
  const changedId = String(changed._id);
  const after = [...before.filter((record) => String(record._id) !== changedId), changed];
  const { changes, stoppedAt } = carryBalancesForward(before.map(toRentMonth), after.map(toRentMonth), changedId);

  const changeById = new Map<string, RecalculatedMonth>(changes.map((change) => [change.id, change]));
  const current = after.map((record) => {
    const change = changeById.get(String(record._id));
    return change
      ? { ...record, previousBalance: change.previousBalance, debtAmount: change.debtAmount, paymentStatus: change.paymentStatus }
      : record;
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
              $set: {
                previousBalance: change.previousBalance,
                debtAmount: change.debtAmount,
                paymentStatus: change.paymentStatus,
                rentHistory: buildHistory(earlier, record)
              }
            }
          }
        };
      }) as Parameters<typeof ShopRecord.bulkWrite>[0],
      { session }
    );
  }

  const notices = changes
    .filter((change) => change.overpaid > 0)
    .map((change) => `${periodText(change)}: the payment is now Rs ${change.overpaid} more than was due. The extra is not carried forward.`);
  if (stoppedAt) {
    notices.push(`${periodText(stoppedAt)}: its previous balance does not match the month before it, so it and the months after it were not changed. Please check it.`);
  }

  return {
    recalculated: changes
      .filter((change) => change.oldDebtAmount !== change.debtAmount)
      .map((change) => ({ month: change.month, year: change.year, oldBalance: change.oldDebtAmount, newBalance: change.debtAmount })),
    notices
  };
}

/** Adds a month of rent for a shop, or corrects it if that month is already recorded. */
export async function saveRentMonth(data: Record<string, unknown>, adminId: string): Promise<RentSaveResult> {
  const shopName = String(data.shopName ?? '').trim();
  const ownerName = String(data.ownerName ?? '').trim();
  if (!shopName || !ownerName) throw new RentError('Shop name and tenant name are required.');

  const period = { month: Number(data.month), year: Number(data.year) };
  const start = getPeriodOf(data.buyDate);
  if (start && getPeriodRank(period) < getPeriodRank(start)) {
    throw new RentError('Selected month/year cannot be before the property start date.');
  }

  return await withTransaction(async (session) => {
    const before = await loadAccount(shopName, ownerName, session);
    const existing = before.find((record) => getPeriodRank(record) === getPeriodRank(period));
    const earlier = before.filter((record) => getPeriodRank(record) < getPeriodRank(period));

    const { due, ...opening } = calculateRentMonth({
      previousBalance: data.previousBalance ?? existing?.previousBalance ?? getOpeningBalance(before, period),
      monthlyRent: data.monthlyRent,
      paymentAmount: 0
    });
    const paymentAmount = Math.min(toAmount(data.paymentAmount), due);
    const { debtAmount, paymentStatus } = calculateRentMonth({ previousBalance: opening.previousBalance, monthlyRent: data.monthlyRent, paymentAmount });

    const values: Record<string, unknown> = {
      ...data,
      ...period,
      previousBalance: opening.previousBalance,
      paymentAmount,
      debtAmount,
      paymentStatus,
      date: String(data.date ?? existing?.date ?? getTodayKey()),
      serialNumber: existing?.serialNumber ?? await generateSerialNumber(session),
      addedBy: adminId
    };
    if (existing) {
      values.buyDate = existing.buyDate ?? data.buyDate;
      values.note = String(data.note ?? existing.note ?? '');
    }
    values.rentHistory = buildHistory(earlier, values);

    const saved = existing
      ? await ShopRecord.findByIdAndUpdate(existing._id, values, { new: true, session })
      : (await ShopRecord.create([values], { session }))[0];
    if (!saved) throw new RentError('Unable to update shop record');

    const carried = await saveCarriedBalances(before, { ...existing, ...values, _id: saved._id }, session);
    return { item: saved, created: !existing, ...carried };
  });
}

/** Edits a saved month. Balances are recalculated only if something that affects them really changed. */
export async function updateRentMonth(id: string, patch: Record<string, unknown>, adminId: string): Promise<RentSaveResult> {
  const changes = Object.fromEntries(Object.entries(patch).filter(([key, value]) => value !== undefined && !DERIVED_FIELDS.includes(key)));

  return await withTransaction(async (session) => {
    const existing = await ShopRecord.findById(id).session(session ?? null).lean() as StoredShopRecord | null;
    if (!existing) throw new RentError('Record not found', 404);

    const affectsBalance = BALANCE_FIELDS.some((field) => field in changes && toAmount(changes[field]) !== toAmount(existing[field]));
    if (!affectsBalance) {
      const item = await ShopRecord.findByIdAndUpdate(id, { ...changes, addedBy: adminId }, { new: true, session });
      return { item, created: false, recalculated: [], notices: [] };
    }

    const merged: StoredShopRecord = { ...existing, ...changes, _id: existing._id };
    const before = await loadAccount(merged.shopName, merged.ownerName, session);
    const others = before.filter((record) => String(record._id) !== id);
    const movedMonth = getPeriodRank(merged) !== getPeriodRank(existing);
    if (movedMonth && others.some((record) => getPeriodRank(record) === getPeriodRank(merged))) {
      throw new RentError(`This shop already has an entry for ${periodText(toRentMonth(merged))}.`, 409);
    }

    const previousBalance = 'previousBalance' in changes
      ? changes.previousBalance
      : movedMonth
        ? getOpeningBalance(others, toRentMonth(merged))
        : existing.previousBalance ?? getOpeningBalance(others, toRentMonth(merged));
    const result = calculateRentMonth({ previousBalance, monthlyRent: merged.monthlyRent, paymentAmount: merged.paymentAmount });

    merged.previousBalance = result.previousBalance;
    merged.debtAmount = result.debtAmount;
    merged.paymentStatus = result.paymentStatus;
    const rentHistory = buildHistory(others.filter((record) => getPeriodRank(record) < getPeriodRank(merged)), merged);

    const item = await ShopRecord.findByIdAndUpdate(
      id,
      {
        ...changes,
        previousBalance: result.previousBalance,
        debtAmount: result.debtAmount,
        paymentStatus: result.paymentStatus,
        rentHistory,
        addedBy: adminId
      },
      { new: true, session }
    );

    const carried = await saveCarriedBalances(before, merged, session);
    if (result.overpaid > 0) {
      carried.notices.unshift(`${periodText(toRentMonth(merged))}: the payment is now Rs ${result.overpaid} more than was due. The extra is not carried forward.`);
    }
    return { item, created: false, ...carried };
  });
}
