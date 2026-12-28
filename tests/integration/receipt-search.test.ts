import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { startMemoryDatabase } from '../support/memory-database';

const cookieJar = new Map<string, string>();
vi.mock('next/headers', () => ({
  headers: async () => new Headers(),
  cookies: async () => ({ get: (name: string) => (cookieJar.has(name) ? { value: cookieJar.get(name) } : undefined) })
}));
vi.mock('next/cache', () => ({ unstable_cache: (load: unknown) => load, revalidateTag: () => undefined }));

import { GET } from '@/app/api/admin/[collection]/route';
import { signAuthToken } from '@/features/auth/server/jwt';
import { authCookieName } from '@/features/auth/server/session';
import { ShopRecord } from '@/features/shops/models/ShopRecord';
import { connectToDatabase } from '@/server/db/connect';

let database: Awaited<ReturnType<typeof startMemoryDatabase>>;
const row = (shopName: string, month: number, extra: object) => ({ shopName, ownerName: 'T', buyDate: new Date('2020-01-01'), monthlyRent: 5000, paymentStatus: 'Due', month, year: 2026, ...extra });

beforeAll(async () => {
  database = await startMemoryDatabase('masjid_test');
  process.env.TEST_MONGO_URI = database.uri;
  process.env.JWT_SECRET = 'only-for-tests-'.repeat(4);
  await connectToDatabase();
  cookieJar.set(authCookieName(), await signAuthToken({ id: '507f1f77bcf86cd799439011', email: 'admin@example.test', role: 'admin' }));
  await ShopRecord.collection.insertMany([
    row('Shop A', 1, { serialNumber: 'SR-000012' }),
    row('Shop B', 9, { serialNumber: 'SR-000120' }),
    row('Shop C', 3, { serialNumber: 'OLD 12' }),
    row('Shop D', 4, {}),
    row('Shop E', 5, { serialNumber: 'SR-000077', deletedAt: new Date() })
  ]);
});
afterAll(async () => {
  await mongoose.disconnect();
  await database?.stop();
});

const search = async (text: string) =>
  (await GET(new Request(`http://localhost/api/admin/shop-records?serial=${encodeURIComponent(text)}`), { params: Promise.resolve({ collection: 'shop-records' }) })).json();
const names = async (text: string) => (await search(text)).items?.map((item: { shopName: string }) => item.shopName).sort() ?? [];

it.each(['SR-000012', 'sr-000012', ' sr 12 ', 'SR12', 'sr–000012', 'SR-۰۰۰۰۱۲', 'SR-٠٠٠٠١٢'])('finds SR-000012 when "%s" is typed', async (text) => {
  expect(await names(text)).toEqual(['Shop A']);
});
it.each(['12', '0012', '۱۲'])('lists every record numbered 12 when "%s" is typed', async (text) => {
  expect(await names(text)).toEqual(['Shop A', 'Shop C']);
});
it('says how many records have no receipt number when nothing is found', async () => {
  expect(await search('999')).toMatchObject({ ok: true, items: [], withoutNumber: 1, deleted: 0 });
});
it('says when the number belongs to a deleted record', async () => {
  expect(await search('77')).toMatchObject({ items: [], deleted: 1 });
});
it('refuses a search without any letter or digit', async () => {
  expect((await search(' - ')).ok).toBe(false);
});
it('gives an older record a number the first time it is edited, and leaves an existing number alone', async () => {
  const admin = { id: '507f1f77bcf86cd799439011', email: 'admin@example.test' };
  const { updateRentMonth } = await import('@/features/shops/server/rent-service');
  const [older, numbered] = await Promise.all(['Shop D', 'Shop A'].map((shopName) => ShopRecord.findOne({ shopName }).lean() as Promise<any>));
  const saved = await updateRentMonth(String(older._id), { note: 'x' }, admin);
  expect((saved.item as any).serialNumber).toMatch(/^SR-\d{6}$/);
  expect(((await updateRentMonth(String(numbered._id), { note: 'x' }, admin)).item as any).serialNumber).toBe('SR-000012');
});
