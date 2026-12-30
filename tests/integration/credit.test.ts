import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { openTestDatabase, read, request, signIn } from '../support/admin-session';

const cookieJar = vi.hoisted(() => new Map<string, string>());
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-forwarded-for': Math.random().toString() }),
  cookies: async () => ({ get: (name: string) => (cookieJar.has(name) ? { value: cookieJar.get(name) } : undefined) })
}));
vi.mock('next/cache', () => ({ unstable_cache: (load: unknown) => load, revalidateTag: () => undefined }));

import * as recordApi from '@/app/api/admin/[collection]/[id]/route';
import * as collectionApi from '@/app/api/admin/[collection]/route';
import * as deletedApi from '@/app/api/admin/deleted/route';
import * as historyApi from '@/app/api/admin/history/route';
import { AuditLog } from '@/features/history/models/AuditLog';
import { ShopRecord } from '@/features/shops/models/ShopRecord';
import { getShopBalances, type ShopBalances } from '@/lib/calculations';

let database: Awaited<ReturnType<typeof openTestDatabase>>;
beforeAll(async () => {
  database = await openTestDatabase();
});
beforeEach(async () => {
  await database.empty();
  await signIn(cookieJar);
});
afterAll(async () => await database?.close());

const shop = { shopName: 'Shop 1', ownerName: 'Tenant A', buyDate: '2025-01-01', monthlyRent: 5000, year: 2026 };
const post = async (body: object) => await read(await collectionApi.POST(request('POST', body), { params: Promise.resolve({ collection: 'shop-records' }) }));
const pay = (month: number, paymentAmount: number, extra: object = {}) => post({ ...shop, month, paymentAmount, date: '2026-06-01', ...extra });
const edit = async (id: string, body: object) => await read(await recordApi.PATCH(request('PATCH', body), { params: Promise.resolve({ collection: 'shop-records', id }) }));
const remove = async (id: string) => await read(await recordApi.DELETE(request('DELETE'), { params: Promise.resolve({ collection: 'shop-records', id }) }));
/** Each month as [credit brought in, still owed, credit left]. */
const account = async (filter: object = {}) =>
  (await ShopRecord.find(filter).sort({ year: 1, month: 1 }).lean<Array<Record<string, number>>>()).map((record) => [record.previousCredit ?? 0, record.debtAmount, record.creditAmount ?? 0]);

describe('rent paid in advance', () => {
  it('is used up by the next months, one after the other', async () => {
    expect((await pay(1, 12_000)).body.item).toMatchObject({ creditAmount: 7000, debtAmount: 0, paymentStatus: 'Clear' });
    for (const month of [2, 3, 4]) await pay(month, 0);
    expect(await account()).toEqual([[0, 0, 7000], [7000, 0, 2000], [2000, 3000, 0], [0, 8000, 0]]);
    expect((await ShopRecord.find().sort({ month: 1 }).lean<Array<{ paymentStatus: string }>>()).map((record) => record.paymentStatus)).toEqual(['Clear', 'Clear', 'Partial', 'Due']);
  });

  it('goes over the end of the year and adds up with a new payment', async () => {
    await pay(12, 6000, { year: 2025 });
    await pay(1, 5000);
    expect(await account()).toEqual([[0, 0, 1000], [1000, 0, 1000]]);
  });

  it('is found again when a month saved by the old version, which knows no credit, is collected again', async () => {
    const first = await pay(10, 12_000);
    // As the old version stores the next month: full rent owed, no credit fields.
    const { _id, serialNumber, creditAmount, previousCredit, ...old } = first.body.item;
    await ShopRecord.collection.insertOne({ ...old, month: 11, paymentAmount: 0, debtAmount: 5000, previousBalance: 0, paymentStatus: 'Due' });
    expect(await account({ month: 11 })).toEqual([[0, 5000, 0]]);
    expect((await pay(11, 0)).status).toBe(200);
    expect(await account()).toEqual([[0, 0, 7000], [7000, 0, 2000]]);
  });

  it('follows a correction of an earlier month, in both directions', async () => {
    await pay(1, 5000);
    await pay(2, 5000);
    await pay(3, 5000);
    const raised = await pay(1, 8000);
    expect(raised.body.recalculated).toEqual([{ month: 2, year: 2026, oldBalance: 0, newBalance: -3000 }, { month: 3, year: 2026, oldBalance: 0, newBalance: -3000 }]);
    expect(await account()).toEqual([[0, 0, 3000], [3000, 0, 3000], [3000, 0, 3000]]);
    await edit(String(raised.body.item._id), { paymentAmount: 4000 });
    expect(await account()).toEqual([[0, 1000, 0], [0, 1000, 0], [0, 1000, 0]]);
  });

  it('is taken back when the month is deleted, and returns when it is restored', async () => {
    const first = await pay(1, 9000);
    await pay(2, 0);
    await pay(3, 0);
    const before = await account();
    await remove(String(first.body.item._id));
    expect(await account()).toEqual([[0, 5000, 0], [0, 10_000, 0]]);
    const [item] = (await read(await deletedApi.GET())).body.items;
    expect((await deletedApi.POST(request('POST', item))).status).toBe(200);
    expect(await account()).toEqual(before);

    // Also a middle month, which itself lives on credit.
    const second = await ShopRecord.findOne({ month: 2 }).lean<{ _id: unknown }>();
    await remove(String(second!._id));
    expect(await account()).toEqual([[0, 0, 4000], [4000, 1000, 0]]);
    await deletedApi.POST(request('POST', (await read(await deletedApi.GET())).body.items[0]));
    expect(await account()).toEqual(before);
  });

  it('cannot be typed in by a client', async () => {
    const { body } = await pay(1, 5000, { creditAmount: 99_000, previousCredit: 99_000 });
    await edit(String(body.item._id), { creditAmount: 99_000, note: 'x' });
    await edit(String(body.item._id), { previousCredit: 99_000, paymentAmount: 6000 });
    expect(await account()).toEqual([[0, 0, 1000]]);
  });

  it('never pays the debt of another tenant', async () => {
    await pay(1, 9000);
    await pay(1, 0, { ownerName: 'Tenant B' });
    await pay(2, 0, { ownerName: 'Tenant B' });
    expect(await account({ ownerName: 'Tenant B' })).toEqual([[0, 5000, 0], [0, 10_000, 0]]);
    expect(getShopBalances(await ShopRecord.find().lean() as never[]) as ShopBalances<unknown>).toMatchObject({ total: 10_000, credit: 4000 });
  });

  it('leaves an old overpaid month as it was until somebody saves it again', async () => {
    const { insertedId } = await ShopRecord.collection.insertOne({ ...shop, month: 1, paymentAmount: 8000, previousBalance: 0, debtAmount: 0, paymentStatus: 'Clear', serialNumber: 'SR-000001' } as never);
    await edit(String(insertedId), { note: 'only a note' });
    expect(await ShopRecord.collection.findOne({})).not.toHaveProperty('creditAmount');
    await pay(1, 8000);
    await pay(2, 0);
    expect(await account()).toEqual([[0, 0, 3000], [3000, 2000, 0]]);
  });

  it('writes the credit to the activity log, but no zeros', async () => {
    await pay(1, 5000);
    await pay(1, 6500);
    await pay(1, 7000, { note: 'again' });
    const { items } = (await read(await historyApi.GET(new Request('http://localhost/?resource=shop-records')))).body;
    const credit = items.map((item: { changes: Array<{ field: string }> }) => item.changes.filter((change) => /credit/i.test(change.field)));
    expect(credit).toEqual([[{ field: 'creditAmount', before: 1500, after: 2000 }], [{ field: 'creditAmount', before: 0, after: 1500 }], []]);
  });
});

describe('the old setting monthsDue', () => {
  it('stays in the record, but is not told as six unpaid months', async () => {
    const { body } = await pay(5, 5000);
    expect(await ShopRecord.findById(body.item._id).lean()).toMatchObject({ monthsDue: 6, debtAmount: 0, paymentStatus: 'Clear' });
    // An entry written before it was left out.
    await AuditLog.updateMany({}, { $push: { changes: { field: 'monthsDue', before: null, after: 6 } } });
    const { items } = (await read(await historyApi.GET(new Request('http://localhost/?resource=shop-records')))).body;
    const fields = items[0].changes.map((change: { field: string }) => change.field);
    expect(fields).toContain('paymentAmount');
    expect(fields).not.toContain('monthsDue');
    expect(JSON.stringify(await AuditLog.find().lean())).toContain('monthsDue');
  });
});
