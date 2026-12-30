import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { startMemoryDatabase } from '../support/memory-database';

const cookieJar = new Map<string, string>();
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-forwarded-for': Math.random().toString() }),
  cookies: async () => ({ get: (name: string) => (cookieJar.has(name) ? { value: cookieJar.get(name) } : undefined) })
}));
vi.mock('next/cache', () => ({ unstable_cache: (load: unknown) => load, revalidateTag: () => undefined }));

import { GET as listRecords, POST as addRecord } from '@/app/api/admin/[collection]/route';
import { DELETE as deleteRecord, PATCH as editRecord } from '@/app/api/admin/[collection]/[id]/route';
import { GET as getDeleted, POST as restore } from '@/app/api/admin/deleted/route';
import { GET as getHistory } from '@/app/api/admin/history/route';
import { GET as getStaffList } from '@/app/api/admin/staff-list/route';
import { resourceMap, type ResourceKey } from '@/features/admin/server/resource-map';
import { AdminUser } from '@/features/auth/models/AdminUser';
import { signInOldAdmin } from '../support/account';
import { authCookieName } from '@/features/auth/server/session';
import { AuditLog } from '@/features/history/models/AuditLog';
import * as publicData from '@/features/public-site/server/public-data';
import { ShopRecord } from '@/features/shops/models/ShopRecord';
import { getStaffAttendanceMonth, getStaffAttendanceOverview } from '@/features/staff/server/staff-attendance';
import { getCurrentPeriod, getShopRentPeriod, getTodayKey } from '@/lib/calculations';
import { connectToDatabase } from '@/server/db/connect';

let database: Awaited<ReturnType<typeof startMemoryDatabase>>;
const signIn = async () => { cookieJar.set(authCookieName(), await signInOldAdmin(AdminUser)); };

beforeAll(async () => {
  database = await startMemoryDatabase('masjid_test');
  process.env.TEST_MONGO_URI = database.uri;
  process.env.JWT_SECRET = 'only-for-tests-'.repeat(4);
  await connectToDatabase();
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
});
beforeEach(signIn);
afterEach(async () => {
  await Promise.all(Object.values(mongoose.models).map((model) => model.collection.deleteMany({})));
});
afterAll(async () => {
  await mongoose.disconnect();
  await database?.stop();
});

const read = async (response: Response) => ({ status: response.status, body: await response.json() });
const url = (path: string) => `http://localhost/api/admin/${path}`;
const add = async (collection: string, body: object) =>
  read(await addRecord(new Request(url(collection), { method: 'POST', body: JSON.stringify(body) }), { params: Promise.resolve({ collection }) }));
const edit = async (collection: string, id: string, body: object) =>
  read(await editRecord(new Request(url(collection), { method: 'PATCH', body: JSON.stringify(body) }), { params: Promise.resolve({ collection, id }) }));
const remove = async (collection: string, id: string, scope = '') =>
  read(await deleteRecord(new Request(url(`${collection}/${id}${scope && `?scope=${scope}`}`), { method: 'DELETE' }), { params: Promise.resolve({ collection, id }) }));
const list = async (collection: string) =>
  (await read(await listRecords(new Request(url(collection)), { params: Promise.resolve({ collection }) }))).body.items as Array<Record<string, any>>;
const deleted = async () => (await read(await getDeleted())).body.items as Array<{ resource: string; group: string; label: string; count: number; deletedBy: string }>;
const undo = async ({ resource, group }: { resource: string; group: string }) =>
  read(await restore(new Request(url('deleted'), { method: 'POST', body: JSON.stringify({ resource, group }) })));
const history = async (query = '') => (await read(await getHistory(new Request(url(`history${query}`))))).body;

const now = getCurrentPeriod();
const settled = getShopRentPeriod(now);
const money = { amount: 100, date: getTodayKey(), ...now };
const EXAMPLES: Record<Exclude<ResourceKey, 'settings'>, object> = {
  'prayer-times': { dateKey: '2026-08-01', fajr: '5:00 AM', zohar: '1:30 PM', asr: '5:00 PM', isha: '8:30 PM', juma: '1:45 PM' },
  'income-records': { title: 'A', source: 'S', ...money },
  'expense-records': { title: 'A', category: 'C', ...money },
  'madrasa-records': { studentName: 'A', fatherName: 'B' },
  'mosque-bedding': { itemName: 'A', category: 'Bedding', quantity: 1 },
  // A day that is over: a mark for a prayer still to come is not saved, so today would fail before Fajr.
  // The last day of its month, so the month view counts this one day.
  'staff-records': { staffName: 'A', role: 'Imam', dateKey: '2026-08-31', fajrAttendance: 'Present' },
  'shop-records': { shopName: 'Shop 1', ownerName: 'T', buyDate: '2020-01-01', monthlyRent: 5000, paymentAmount: 1000, ...settled },
  donations: { donorName: 'A', type: 'Friday', ...money },
  'ramadan-donations': { donorName: 'A', ...money },
  'ramadan-expenses': { title: 'A', ...money },
  'fitrah-records': { familyName: 'A', type: 'Fitrah', membersCount: 2, amount: 100, year: now.year },
  projects: { title: 'A', description: 'D', status: 'Incomplete', targetAmount: 100, collectedAmount: 40 },
  gallery: { title: 'A', mediaType: 'image', url: 'https://example.test/a.jpg' },
  'hero-slides': { title: 'A', imageUrl: 'https://example.test/a.jpg', active: true },
  announcements: { style: 'Banner', titleEn: 'A', titleUr: 'A', startDate: getTodayKey(), endDate: getTodayKey(), active: true }
};

/** Everything a visitor can see, from the same functions the pages and PDFs use. */
async function publicView() {
  const { getIncomeRecords, getExpenseRecords, getShopRecords, getDonationRecords, getRamadanDonationRecords, getRamadanExpenseRecords, getFitrahRecords, getProjects, getGallery, getHeroSlides, getSummaryMetrics, getTodayPrayerTimes } = publicData;
  const lists = await Promise.all([getIncomeRecords, getExpenseRecords, getShopRecords, getDonationRecords, getRamadanDonationRecords, getRamadanExpenseRecords, getFitrahRecords, getProjects, getGallery, getHeroSlides].map((load) => load()));
  return {
    counts: lists.map((records) => records?.length),
    metrics: await getSummaryMetrics(),
    fajr: (await getTodayPrayerTimes())?.fajr,
    staff: (await getStaffAttendanceOverview()).map((role) => role.staffName),
    attendance: (await getStaffAttendanceMonth('Imam', 8, 2026)).summary.fajr
  };
}

describe('safe delete', () => {
  it('hides every kind of record from lists, public pages and totals, and restores it unchanged', async () => {
    const empty = await publicView();
    for (const [collection, example] of Object.entries(EXAMPLES)) expect((await add(collection, example)).status, collection).toBe(201);
    const full = await publicView();
    expect(full.counts).toEqual(Array(10).fill(1));
    expect(full).toMatchObject({ fajr: '05:00', attendance: 1, metrics: { totalDonation: 100, yearlyExpense: 100, totalFitrah: 100, activeProjects: 1, totalShopRentReceived: 1000 } });

    const originals = new Map<string, unknown>();
    for (const collection of Object.keys(EXAMPLES)) {
      const model = resourceMap[collection as ResourceKey].model as mongoose.Model<any>;
      originals.set(collection, await model.collection.findOne({}));
      const [record] = await list(collection);
      expect(await remove(collection, record._id), collection).toMatchObject({ status: 200, body: { deleted: 1 } });
      expect(await list(collection), collection).toEqual([]);
      expect(await model.collection.countDocuments(), 'still in the database').toBe(1);
    }
    expect(await publicView()).toEqual(empty);
    expect((await read(await getStaffList())).body.items).toEqual([]);

    const items = await deleted();
    expect(items).toHaveLength(Object.keys(EXAMPLES).length);
    expect(items[0].deletedBy).toBe('admin@example.test');
    for (const item of items) expect((await undo(item)).status, item.resource).toBe(200);
    for (const [collection, original] of originals) {
      expect(await (resourceMap[collection as ResourceKey].model as mongoose.Model<any>).collection.findOne({}), collection).toEqual(original);
    }
    expect(await publicView()).toEqual(full);
    expect(await deleted()).toEqual([]);
  });

  it('treats records saved before this feature as not deleted', async () => {
    await mongoose.connection.collection('donations').insertOne({ donorName: 'Old', type: 'Friday', amount: 70, ...now });
    expect(await list('donations')).toHaveLength(1);
    expect(await publicData.getDonationRecords()).toHaveLength(1);
    expect(await publicData.getSummaryMetrics()).toMatchObject({ totalDonation: 70 });
  });

  it('cannot edit or delete a deleted record, or delete the settings', async () => {
    const { body } = await add('projects', EXAMPLES.projects);
    await remove('projects', body.item._id);
    expect((await edit('projects', body.item._id, { title: 'B' })).status).toBe(404);
    expect((await remove('projects', body.item._id)).status).toBe(404);
    expect((await remove('projects', 'nonsense')).status).toBe(404);

    const settings = await add('settings', { masjidName: 'M', address: 'A', phone: '1' });
    expect((await remove('settings', settings.body.item._id)).status).toBe(400);
  });

  it('needs a login', async () => {
    const { body } = await add('projects', EXAMPLES.projects);
    cookieJar.clear();
    try {
      expect((await remove('projects', body.item._id)).status).toBe(401);
      expect((await getDeleted()).status).toBe(401);
      expect((await undo({ resource: 'projects', group: 'a'.repeat(24) })).status).toBe(401);
      expect((await getHistory(new Request(url('history')))).status).toBe(401);
    } finally {
      await signIn();
    }
  });

  it('refuses to restore nonsense or the same thing twice', async () => {
    expect((await undo({ resource: 'constructor', group: 'a'.repeat(24) })).status).toBe(400);
    expect((await undo({ resource: 'projects', group: 'x' })).status).toBe(400);
    expect((await undo({ resource: 'projects', group: 'a'.repeat(24) })).status).toBe(404);
  });

  it('a deleted prayer timetable lets the previous one show, and its date can be used again', async () => {
    const times = EXAMPLES['prayer-times'];
    await add('prayer-times', { ...times, dateKey: '2026-07-01', fajr: '4:30 AM' });
    const august = await add('prayer-times', times);
    await remove('prayer-times', august.body.item._id);
    expect((await publicData.getTodayPrayerTimes())?.fajr).toBe('04:30');

    await undo((await deleted())[0]);
    expect((await publicData.getTodayPrayerTimes())?.fajr).toBe('05:00');

    await remove('prayer-times', august.body.item._id);
    expect((await add('prayer-times', { ...times, fajr: '5:20 AM' })).status).toBe(200);
    expect((await publicData.getTodayPrayerTimes())?.fajr).toBe('05:20');
    expect(await deleted()).toEqual([]);
  });

  it('deletes and restores all days of one staff member together', async () => {
    const day = EXAMPLES['staff-records'];
    await add('staff-records', { ...day, dateKey: '2026-07-01' });
    const second = await add('staff-records', { ...day, dateKey: '2026-07-02' });
    await add('staff-records', { ...day, staffName: 'B' });
    expect((await remove('staff-records', second.body.item._id, 'account')).body.deleted).toBe(2);
    expect((await list('staff-records')).map((record) => record.staffName)).toEqual(['B']);

    const [item] = await deleted();
    expect(item).toMatchObject({ label: 'A', count: 2 });
    const again = await add('staff-records', { ...day, dateKey: '2026-07-02' });
    expect((await undo(item)).status).toBe(409);
    await remove('staff-records', again.body.item._id);
    expect((await undo(item)).body.restored).toBe(2);
  });
});

describe('deleting shop rent', () => {
  const shop = { shopName: 'Shop 1', ownerName: 'Tenant A', buyDate: '2026-01-01', monthlyRent: 5000, year: 2026 };
  const pay = async (month: number, paymentAmount: number, extra: object = {}) => (await add('shop-records', { ...shop, month, paymentAmount, ...extra })).body.item;
  const account = async () => (await ShopRecord.find({ ownerName: 'Tenant A' }).sort({ month: 1 }).lean<any[]>()).map((record) => [record.month, record.previousBalance, record.debtAmount]);

  it('one month: later balances follow, and restoring brings the old ones back', async () => {
    await pay(5, 5000);
    const june = await pay(6, 0);
    await pay(7, 1000);
    await pay(8, 0);
    const before = await account();
    expect(before).toEqual([[5, 0, 0], [6, 0, 5000], [7, 5000, 9000], [8, 9000, 14000]]);

    const result = await remove('shop-records', june._id);
    expect(result.body).toMatchObject({ deleted: 1, recalculated: [{ month: 7, oldBalance: 9000, newBalance: 4000 }, { month: 8, oldBalance: 14000, newBalance: 9000 }] });
    expect(await account()).toEqual([[5, 0, 0], [7, 0, 4000], [8, 4000, 9000]]);

    const [item] = await deleted();
    expect(item).toMatchObject({ label: 'Shop 1 — Tenant A, 6/2026', count: 1 });
    expect((await undo(item)).status).toBe(200);
    expect(await account()).toEqual(before);
  });

  it('restoring a month uses the balance as it is now if an earlier month was corrected meanwhile', async () => {
    await pay(5, 0);
    const june = await pay(6, 0);
    await pay(7, 0);
    await remove('shop-records', june._id);
    await pay(5, 5000);
    await undo((await deleted())[0]);
    expect(await account()).toEqual([[5, 0, 0], [6, 0, 5000], [7, 5000, 10000]]);
  });

  it('keeps an opening balance typed in by hand', async () => {
    const may = await pay(5, 0, { previousBalance: 20000 });
    await pay(6, 0);
    await remove('shop-records', may._id);
    expect(await account()).toEqual([[6, 0, 5000]]);
    await undo((await deleted())[0]);
    expect(await account()).toEqual([[5, 20000, 25000], [6, 25000, 30000]]);
  });

  it('whole shop: goes and returns together, without touching another tenant', async () => {
    await pay(5, 0);
    const june = await pay(6, 0);
    await pay(6, 0, { ownerName: 'Tenant B' });
    expect((await remove('shop-records', june._id, 'account')).body).toMatchObject({ deleted: 2, recalculated: [] });
    expect((await publicData.getShopRecords())?.map((record) => record.ownerName)).toEqual(['Tenant B']);
    const [item] = await deleted();
    expect(item).toMatchObject({ label: 'Shop 1 — Tenant A', count: 2 });
    await undo(item);
    expect(await account()).toEqual([[5, 0, 5000], [6, 5000, 10000]]);
  });

  it('refuses to restore a month that was entered again, and never reuses a serial number', async () => {
    const may = await pay(5, 0);
    await remove('shop-records', may._id);
    const again = await pay(5, 1000);
    expect(again.serialNumber).not.toBe(may.serialNumber);
    const [item] = await deleted();
    expect(await undo(item)).toMatchObject({ status: 409, body: { message: expect.stringContaining('5/2026') } });
    expect(await account()).toEqual([[5, 0, 4000]]);
  });
});

describe('change history', () => {
  it('says who changed what and when, including recalculated months', async () => {
    const shop = { shopName: 'Shop 1', ownerName: 'T', buyDate: '2026-01-01', monthlyRent: 5000, year: 2026 };
    await add('shop-records', { ...shop, month: 5, paymentAmount: 0 });
    await add('shop-records', { ...shop, month: 6, paymentAmount: 0 });
    await add('shop-records', { ...shop, month: 5, paymentAmount: 5000 });
    const { items, total } = await history('?resource=shop-records');
    expect(total).toBe(4);
    const [recalculated, corrected] = items;
    expect(corrected).toMatchObject({ action: 'update', adminEmail: 'admin@example.test', label: 'Shop 1 — T, 5/2026' });
    expect(corrected.changes).toContainEqual({ field: 'paymentAmount', before: 0, after: 5000 });
    expect(recalculated).toMatchObject({ action: 'recalculate', label: 'Shop 1 — T, 6/2026' });
    expect(recalculated.changes).toContainEqual({ field: 'debtAmount', before: 10000, after: 5000 });
    expect(Date.now() - new Date(corrected.at).getTime()).toBeLessThan(60_000);
  });

  it('covers add, edit, delete and restore, and skips a save that changed nothing', async () => {
    const { body } = await add('donations', EXAMPLES.donations);
    await edit('donations', body.item._id, { amount: 250 });
    await edit('donations', body.item._id, { amount: 250 });
    await remove('donations', body.item._id);
    await undo((await deleted())[0]);
    const { items } = await history();
    expect(items.map((item: any) => item.action)).toEqual(['restore', 'delete', 'update', 'create']);
    expect(items[2].changes).toEqual([{ field: 'amount', before: 100, after: 250 }]);
    expect((await history('?resource=projects')).items).toEqual([]);
  });

  it('is saved together with the change or not at all', async () => {
    const failing = vi.spyOn(AuditLog, 'create').mockRejectedValue(new Error('no history'));
    try {
      expect((await add('donations', EXAMPLES.donations)).status).toBe(400);
    } finally {
      failing.mockRestore();
    }
    expect(await list('donations')).toEqual([]);
  });

  it('an edit changes only the fields that were sent', async () => {
    const { body } = await add('staff-records', EXAMPLES['staff-records']);
    await edit('staff-records', body.item._id, { note: 'late' });
    expect((await list('staff-records'))[0]).toMatchObject({ note: 'late', fajrAttendance: 'Present' });
  });
});
