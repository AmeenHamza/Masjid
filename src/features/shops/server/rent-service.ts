import 'server-only';
import type { ClientSession } from 'mongoose';
import { withTransaction } from '@/server/db/connect';
import { RequestError } from '@/server/request-error';
import { recordHistory, type AdminActor } from '@/features/history/server/audit';
import { ShopRecord } from '@/features/shops/models/ShopRecord';
import { buildHistory, generateSerialNumber, loadAccount, periodText, saveCarriedBalances, toRentMonth, withMonth, type StoredShopRecord } from '@/features/shops/server/rent-account';
import { calculateRentMonth, getOpeningBalance, getOpeningBalances, getPeriodOf, getPeriodRank, getTodayKey, toAmount } from '@/lib/calculations';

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

/** Adds a month of rent for a shop, or corrects it if that month is already recorded. */
export async function saveRentMonth(data: Record<string, unknown>, admin: AdminActor, check?: (exists: boolean) => void): Promise<RentSaveResult> {
  const shopName = String(data.shopName ?? '').trim();
  const ownerName = String(data.ownerName ?? '').trim();
  if (!shopName || !ownerName) throw new RequestError('Shop name and tenant name are required.');

  const period = { month: Number(data.month), year: Number(data.year) };
  const start = getPeriodOf(data.buyDate);
  if (start && getPeriodRank(period) < getPeriodRank(start)) {
    throw new RequestError('Selected month/year cannot be before the property start date.');
  }

  return await withTransaction(async (session) => {
    const before = await loadAccount(shopName, ownerName, session);
    const existing = before.find((record) => getPeriodRank(record) === getPeriodRank(period));
    check?.(Boolean(existing));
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
      addedBy: admin.id
    };
    if (existing) {
      values.buyDate = existing.buyDate ?? data.buyDate;
      values.note = String(data.note ?? existing.note ?? '');
    }
    values.rentHistory = buildHistory(earlier, values);

    const saved = existing
      ? await ShopRecord.findByIdAndUpdate(existing._id, values, { new: true, session })
      : (await ShopRecord.create([values], { session }))[0];
    if (!saved) throw new RequestError('Unable to update shop record');

    await recordHistory([{ action: existing ? 'update' : 'create', resource: 'shop-records', before: existing, after: saved.toObject() }], admin, session);
    const after = withMonth(before, { ...existing, ...values, _id: saved._id });
    const carried = await saveCarriedBalances(getOpeningBalances(before.map(toRentMonth)), after, admin, session, String(saved._id));
    return { item: saved, created: !existing, ...carried };
  });
}

/** Edits a saved month. Balances are recalculated only if something that affects them really changed. */
export async function updateRentMonth(id: string, patch: Record<string, unknown>, admin: AdminActor): Promise<RentSaveResult> {
  const changes = Object.fromEntries(Object.entries(patch).filter(([key, value]) => value !== undefined && !DERIVED_FIELDS.includes(key)));

  return await withTransaction(async (session) => {
    const existing = await ShopRecord.findById(id).session(session ?? null).lean() as StoredShopRecord | null;
    if (!existing) throw new RequestError('Record not found', 404);

    // Entries saved before receipt numbers existed get one the first time they are edited.
    if (!existing.serialNumber) changes.serialNumber = await generateSerialNumber(session);

    const affectsBalance = BALANCE_FIELDS.some((field) => field in changes && toAmount(changes[field]) !== toAmount(existing[field]));
    if (!affectsBalance) {
      const item = await ShopRecord.findByIdAndUpdate(id, { ...changes, addedBy: admin.id }, { new: true, session });
      await recordHistory([{ action: 'update', resource: 'shop-records', before: existing, after: item?.toObject() }], admin, session);
      return { item, created: false, recalculated: [], notices: [] };
    }

    const merged: StoredShopRecord = { ...existing, ...changes, _id: existing._id };
    const before = await loadAccount(merged.shopName, merged.ownerName, session);
    const others = before.filter((record) => String(record._id) !== id);
    const movedMonth = getPeriodRank(merged) !== getPeriodRank(existing);
    if (movedMonth && others.some((record) => getPeriodRank(record) === getPeriodRank(merged))) {
      throw new RequestError(`This shop already has an entry for ${periodText(toRentMonth(merged))}.`, 409);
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
        addedBy: admin.id
      },
      { new: true, session }
    );

    await recordHistory([{ action: 'update', resource: 'shop-records', before: existing, after: item?.toObject() }], admin, session);
    const carried = await saveCarriedBalances(getOpeningBalances(before.map(toRentMonth)), withMonth(before, merged), admin, session, id);
    if (result.overpaid > 0) {
      carried.notices.unshift(`${periodText(toRentMonth(merged))}: the payment is now Rs ${result.overpaid} more than was due. The extra is not carried forward.`);
    }
    return { item, created: false, ...carried };
  });
}

/**
 * Marks months of one shop as deleted and carries the remaining balances
 * forward. Without `wholeAccount` only the given month goes. Runs inside the
 * caller's transaction.
 */
export async function planRentDeletion(record: Record<string, unknown>, wholeAccount: boolean, session?: ClientSession) {
  const account = await loadAccount(record.shopName, record.ownerName, session);
  const openings = getOpeningBalances(account.map(toRentMonth));
  const targets = wholeAccount ? account : account.filter((entry) => String(entry._id) === String(record._id));
  return { account, openings, targets };
}

export async function carryAfterDeletion(
  { account, openings, targets }: Awaited<ReturnType<typeof planRentDeletion>>,
  admin: AdminActor,
  session?: ClientSession
) {
  const deleted = new Set(targets.map((record) => String(record._id)));
  return await saveCarriedBalances(openings, account.filter((record) => !deleted.has(String(record._id))), admin, session);
}

/** Puts deleted months back into their account. Call before their deletion mark is removed. */
export async function carryAfterRestore(restored: StoredShopRecord[], admin: AdminActor, session?: ClientSession) {
  const live = await loadAccount(restored[0].shopName, restored[0].ownerName, session);
  const taken = restored.find((record) => live.some((entry) => getPeriodRank(entry) === getPeriodRank(record)));
  if (taken) {
    throw new RequestError(`This shop already has a new entry for ${periodText(toRentMonth(taken))}. Delete that one first to restore the old one.`, 409);
  }

  // A restored month counts as carried forward if it was when it was deleted.
  const openings = getOpeningBalances(live.map(toRentMonth));
  for (const record of restored) openings.set(String(record._id), toAmount(record.deletedOpeningBalance));
  return await saveCarriedBalances(openings, [...live, ...restored], admin, session);
}
