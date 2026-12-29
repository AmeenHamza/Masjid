import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { startMemoryDatabase } from '../support/memory-database';

const cookieJar = new Map<string, string>();
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-forwarded-for': Math.random().toString() }),
  cookies: async () => ({
    get: (name: string) => (cookieJar.has(name) ? { value: cookieJar.get(name) } : undefined),
    set: (name: string, value: string) => cookieJar.set(name, value)
  })
}));
vi.mock('next/cache', () => ({ unstable_cache: (load: unknown) => load, revalidateTag: () => undefined, revalidatePath: () => undefined }));
vi.mock('@/features/prayer-times/server/sun-times', () => ({ getMaghribTime: async () => null, getSunTimes: async () => null }));

import { GET, POST } from '@/app/api/admin/[collection]/route';
import { PATCH } from '@/app/api/admin/[collection]/[id]/route';
import { signAuthToken } from '@/features/auth/server/jwt';
import { AdminUser } from '@/features/auth/models/AdminUser';
import { signInOldAdmin } from '../support/account';
import { authCookieName } from '@/features/auth/server/session';
import { Donation } from '@/features/finance/models/Donation';
import { PrayerTimes } from '@/features/prayer-times/models/PrayerTimes';
import { getDonationRecords, getShopRecords, getSummaryMetrics, getTodayPrayerTimes } from '@/features/public-site/server/public-data';
import { ShopRecord } from '@/features/shops/models/ShopRecord';
import { connectToDatabase } from '@/server/db/connect';

let database: Awaited<ReturnType<typeof startMemoryDatabase>>;

beforeAll(async () => {
  database = await startMemoryDatabase('masjid_test');
  process.env.TEST_MONGO_URI = database.uri;
  process.env.JWT_SECRET = 'only-for-tests-'.repeat(4);
  await connectToDatabase();
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
});

beforeEach(async () => {
  cookieJar.set(authCookieName(), await signInOldAdmin(AdminUser));
});

afterEach(async () => {
  vi.useRealTimers();
  await Promise.all(Object.values(mongoose.models).map((model) => model.deleteMany({})));
});

afterAll(async () => {
  await mongoose.disconnect();
  await database?.stop();
});

async function send(method: 'POST' | 'PATCH', collection: string, body: object, id = '') {
  const request = new Request(`http://localhost/api/admin/${collection}/${id}`, { method, body: JSON.stringify(body) });
  const response = method === 'POST'
    ? await POST(request, { params: Promise.resolve({ collection }) })
    : await PATCH(request, { params: Promise.resolve({ collection, id }) });
  return { status: response.status, body: await response.json() };
}

const shop = { shopName: 'Shop 1', ownerName: 'Tenant A', buyDate: '2026-01-01', monthlyRent: 5000, year: 2026 };
const pay = (month: number, paymentAmount: number, extra: object = {}) =>
  send('POST', 'shop-records', { ...shop, month, paymentAmount, date: `2026-0${month + 1}-05`, ...extra });
const balances = async (filter: object = {}) =>
  (await ShopRecord.find(filter).sort({ year: 1, month: 1 }).lean()).map((record: any) => record.debtAmount);

describe('shop rent (finding 1)', () => {
  it('correcting an old month recalculates every later month', async () => {
    await pay(5, 0);
    await pay(6, 0);
    await pay(7, 5000);
    expect(await balances()).toEqual([5000, 10000, 10000]);

    const corrected = await pay(5, 5000);
    expect(corrected.status).toBe(200);
    expect(corrected.body.recalculated).toEqual([
      { month: 6, year: 2026, oldBalance: 10000, newBalance: 5000 },
      { month: 7, year: 2026, oldBalance: 10000, newBalance: 5000 }
    ]);
    expect(await balances()).toEqual([0, 5000, 5000]);

    const july = await ShopRecord.findOne({ month: 7 }).lean<any>();
    expect(july).toMatchObject({ previousBalance: 5000, paymentAmount: 5000, paymentStatus: 'Partial' });
    expect(july.rentHistory['2026-06'].remainingBalance).toBe(5000);
    expect(await ShopRecord.countDocuments()).toBe(3);
  });

  it('editing the rent with PATCH updates that month and the later ones', async () => {
    const may = await pay(5, 0);
    await pay(6, 0);
    const edited = await send('PATCH', 'shop-records', { monthlyRent: 6000 }, may.body.item._id);
    expect(edited.status).toBe(200);
    expect(await balances()).toEqual([6000, 11000]);
  });

  it('ignores a balance sent by the client', async () => {
    const may = await pay(5, 0);
    await send('PATCH', 'shop-records', { debtAmount: 1, paymentStatus: 'Clear', rentHistory: {} }, may.body.item._id);
    expect(await ShopRecord.findOne().lean()).toMatchObject({ debtAmount: 5000, paymentStatus: 'Due' });
  });

  it('editing only a note leaves an old, inconsistent record exactly as it was', async () => {
    const old = await ShopRecord.collection.insertOne({ ...shop, buyDate: new Date('2026-01-01'), month: 5, paymentAmount: 0, debtAmount: 777, paymentStatus: 'Partial' });
    const id = String(old.insertedId);
    await send('PATCH', 'shop-records', { ...shop, month: 5, note: 'called him', vacated: true }, id);
    expect(await ShopRecord.findById(id).lean()).toMatchObject({ note: 'called him', vacated: true, debtAmount: 777, paymentStatus: 'Partial' });
  });

  it('does not touch another tenant or a balance typed in by hand', async () => {
    await pay(5, 0);
    await pay(6, 0, { previousBalance: 1000 });
    await pay(6, 0, { ownerName: 'Tenant B' });
    const corrected = await pay(5, 5000);
    expect(corrected.body.recalculated).toEqual([]);
    expect(corrected.body.notices).toHaveLength(1);
    expect(await balances({ ownerName: 'Tenant A' })).toEqual([0, 6000]);
    expect(await balances({ ownerName: 'Tenant B' })).toEqual([5000]);
  });

  it('adding a missed earlier month carries it forward across the year end', async () => {
    await send('POST', 'shop-records', { ...shop, buyDate: '2025-01-01', month: 1, year: 2026, paymentAmount: 0 });
    const added = await send('POST', 'shop-records', { ...shop, buyDate: '2025-01-01', month: 12, year: 2025, paymentAmount: 2000 });
    expect(added.status).toBe(201);
    expect(await balances()).toEqual([3000, 8000]);
  });

  it('matches the shop whatever the letter case, and refuses impossible months', async () => {
    await pay(5, 0);
    await pay(6, 0, { shopName: 'shop 1' });
    await pay(5, 5000);
    expect(await balances()).toEqual([0, 5000]);
    expect((await pay(5, 0, { buyDate: '2026-06-01' })).status).toBe(400);

    const june = await ShopRecord.findOne({ month: 6 }).lean<any>();
    expect((await send('PATCH', 'shop-records', { month: 5 }, String(june._id))).status).toBe(409);
    expect((await send('PATCH', 'shop-records', { month: 5 }, '507f1f77bcf86cd799439011')).status).toBe(404);
  });
});

describe('public totals', () => {
  it('include every record, not only the newest 200 (finding 2)', async () => {
    await Donation.insertMany(Array.from({ length: 450 }, () => ({ donorName: 'D', type: 'Friday', amount: 10, month: 8, year: 2026 })));
    const records = (await getDonationRecords())!;
    expect(records).toHaveLength(450);
    expect(records.reduce((sum, record) => sum + record.amount, 0)).toBe(4500);
  });

  it('do not send internal fields to visitors', async () => {
    await pay(5, 0, { contactNumber: '0300-0000000' });
    const [record] = (await getShopRecords())!;
    expect(record).toMatchObject({ shopName: 'Shop 1', ownerName: 'Tenant A', debtAmount: 5000 });
    expect(record).not.toHaveProperty('contactNumber');
    expect(record).not.toHaveProperty('addedBy');
  });

  it('change month at midnight in Karachi (finding 8)', async () => {
    await Donation.create({ donorName: 'D', type: 'Friday', amount: 700, month: 7, year: 2026 });
    await Donation.create({ donorName: 'D', type: 'Friday', amount: 800, month: 8, year: 2026 });
    await pay(6, 60);
    await pay(7, 70);

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime('2026-07-31T18:59:00Z');
    expect(await getSummaryMetrics()).toMatchObject({ totalDonation: 700, totalIncome: 760, totalShopBalance: 4940 });
    vi.setSystemTime('2026-07-31T19:01:00Z');
    expect(await getSummaryMetrics()).toMatchObject({ totalDonation: 800, totalIncome: 870, totalShopBalance: 9870 });
  });

  it('gives new records the date in Karachi', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime('2026-07-31T20:00:00Z');
    cookieJar.set(authCookieName(), await signInOldAdmin(AdminUser));
    const saved = await send('POST', 'income-records', { title: 'I', source: 'S', amount: 5, month: 8, year: 2026 });
    expect(saved.body.item.date).toBe('2026-08-01');
  });
});

describe('prayer times (finding 10)', () => {
  const times = { fajr: '5:00 AM', zohar: '1:30 PM', asr: '5:00 PM', isha: '8:30 PM', juma: '1:45 PM' };

  it('saving a new date keeps the older timetables and shows the new one', async () => {
    await send('POST', 'prayer-times', { ...times, dateKey: '2026-08-01' });
    await send('POST', 'prayer-times', { ...times, dateKey: '2026-08-10', fajr: '5:15 AM' });
    expect(await PrayerTimes.countDocuments()).toBe(2);
    expect((await getTodayPrayerTimes()).fajr).toBe('05:15');
  });

  it('saving the same date updates it instead of adding a second one', async () => {
    await send('POST', 'prayer-times', { ...times, dateKey: '2026-08-01' });
    expect((await send('POST', 'prayer-times', { ...times, dateKey: '2026-08-01', isha: '9:00 PM' })).status).toBe(200);
    expect(await PrayerTimes.find().lean()).toMatchObject([{ isha: '21:00' }]);
  });

  it('editing keeps the others, and shows the timetable saved last even if its date is older', async () => {
    const first = await send('POST', 'prayer-times', { ...times, dateKey: '2026-08-01' });
    await send('POST', 'prayer-times', { ...times, dateKey: '2026-08-10' });
    await send('PATCH', 'prayer-times', { fajr: '4:45 AM' }, first.body.item._id);
    expect(await PrayerTimes.countDocuments()).toBe(2);
    expect((await getTodayPrayerTimes()).fajr).toBe('04:45');

    const list = await (await GET(new Request('http://localhost/api/admin/prayer-times'), { params: Promise.resolve({ collection: 'prayer-times' }) })).json();
    expect(list.items[0].dateKey).toBe('2026-08-01');
  });

  it('editing with a new date saves a new timetable and keeps the original', async () => {
    const first = await send('POST', 'prayer-times', { ...times, dateKey: '2026-08-01' });
    await send('PATCH', 'prayer-times', { ...times, dateKey: '2026-08-20', asr: '5:30 PM' }, first.body.item._id);
    expect((await PrayerTimes.find().sort({ dateKey: 1 }).lean()).map((record: any) => [record.dateKey, record.asr]))
      .toEqual([['2026-08-01', '17:00'], ['2026-08-20', '17:30']]);
  });
});

describe('safety (step 1 and finding 11)', () => {
  it('refuses to connect when only the live address is set, even if already connected', async () => {
    const uri = process.env.TEST_MONGO_URI;
    delete process.env.TEST_MONGO_URI;
    process.env.MONGO_URI = 'mongodb+srv://u:p@live.invalid/masjid';
    try {
      await expect(connectToDatabase()).rejects.toThrow('[database safety]');
    } finally {
      delete process.env.MONGO_URI;
      process.env.TEST_MONGO_URI = uri;
    }
  });

  it('rejects a login token signed with the old published secret, and any token when no secret is set', async () => {
    const { SignJWT } = await import('jose');
    const forged = await new SignJWT({ id: 'x', email: 'x', role: 'admin' }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime('1h').sign(new TextEncoder().encode('dev-secret'));
    cookieJar.set(authCookieName(), forged);
    expect((await send('POST', 'income-records', {})).status).toBe(401);

    const secret = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;
    try {
      expect((await send('POST', 'income-records', {})).status).toBe(401);
      await expect(signAuthToken({ id: 'x', email: 'x', role: 'admin' })).rejects.toThrow('JWT_SECRET is not set');
    } finally {
      process.env.JWT_SECRET = secret;
    }
  });
});
