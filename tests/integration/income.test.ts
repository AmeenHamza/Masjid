import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { openTestDatabase, read, request, signIn } from '../support/admin-session';

const cookieJar = vi.hoisted(() => new Map<string, string>());
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-forwarded-for': Math.random().toString() }),
  cookies: async () => ({ get: (name: string) => (cookieJar.has(name) ? { value: cookieJar.get(name) } : undefined) })
}));
vi.mock('next/cache', () => ({ unstable_cache: (load: unknown) => load, revalidateTag: () => undefined }));
vi.mock('next-intl/server', () => ({
  getTranslations: async ({ namespace }: { namespace: string }) => (key: string, values?: object) => [`${namespace}.${key}`, ...Object.values(values ?? {})].join(' ')
}));

import * as recordApi from '@/app/api/admin/[collection]/[id]/route';
import { GET as getAdminIncome } from '@/app/api/admin/income/route';
import * as visibilityApi from '@/app/api/admin/visibility/route';
import { GET as getHome } from '@/app/api/public/home/route';
import { Donation } from '@/features/finance/models/Donation';
import { IncomeRecord } from '@/features/finance/models/IncomeRecord';
import { getSummaryMetrics } from '@/features/public-site/server/public-data';
import { loadIncomePage } from '@/features/records-pages/server/finance-pages';
import { ShopRecord } from '@/features/shops/models/ShopRecord';
import { getCurrentPeriod } from '@/lib/calculations';
import { insertSampleData } from '../support/sample-data';

let database: Awaited<ReturnType<typeof openTestDatabase>>;
beforeAll(async () => {
  database = await openTestDatabase();
});
beforeEach(async () => {
  await database.empty();
  await signIn(cookieJar);
});
afterAll(async () => await database?.close());

const digits = (text: string) => Number(text.replace(/[^\d]/g, ''));
const adminIncome = async ({ month, year }: { month: number; year: number }) => read(await getAdminIncome(new Request(`http://localhost/api/admin/income?month=${month}&year=${year}`)));

describe('total income', () => {
  it('is the same on the dashboard, Home, the Income page and in the reports, and changes no record', async () => {
    await insertSampleData();
    const stored = async () => JSON.stringify(await Promise.all([Donation, ShopRecord, IncomeRecord].map((model) => model.collection.find().sort({ _id: 1 }).toArray())));
    const before = await stored();
    const period = getCurrentPeriod();

    // The older total left out the 1,000 of other income: it was 24,500.
    expect(await getSummaryMetrics()).toMatchObject({ totalDonation: 12500, totalShopRentReceived: 12000, otherIncome: 1000, totalIncome: 25500 });
    expect((await read(await getHome())).body.metrics).toMatchObject({ totalIncome: 25500, otherIncome: 1000 });
    expect((await adminIncome(period)).body.income).toEqual({ donations: 12500, shopRent: 12000, other: 1000, total: 25500 });

    const page = (await loadIncomePage('en', {}))!;
    expect(digits(page.figures[0].value)).toBe(25500);
    expect(page.figures[0].parts!.map((part) => digits(part.value))).toEqual([12500, 12000, 1000]);
    expect(page.report!.totals.map((total) => total.value)).toEqual([1000, 12500, 12000, 1000, 25500]);

    const year = (await adminIncome({ month: 0, year: period.year })).body.income;
    expect(digits(page.figures[1].value)).toBe(year.total);
    expect((await loadIncomePage('en', { month: '0' }))!.report!.totals.at(-1)!.value).toBe(year.total);
    expect(await stored()).toBe(before);
  });

  it('leaves out a deleted record, and hides other income with the Income page', async () => {
    const period = getCurrentPeriod();
    const [first] = await IncomeRecord.create([{ title: 'Hall', source: 'Hall', amount: 700, ...period }, { title: 'Scrap', source: 'Sale', amount: 30, ...period }]);
    expect(await getSummaryMetrics()).toMatchObject({ totalIncome: 730 });
    await recordApi.DELETE(request('DELETE'), { params: Promise.resolve({ collection: 'income-records', id: String(first._id) }) });
    expect(await getSummaryMetrics()).toMatchObject({ totalIncome: 30, otherIncome: 30 });
    await visibilityApi.PUT(request('PUT', { hidden: ['income'] }));
    const { metrics } = (await read(await getHome())).body;
    expect(metrics).not.toHaveProperty('otherIncome');
    expect(metrics).not.toHaveProperty('totalIncome');
  });

  it('is told only to those who may see all three parts', async () => {
    await signIn(cookieJar, ['income-records:view', 'donations:view']);
    expect((await adminIncome(getCurrentPeriod())).status).toBe(403);
    await signIn(cookieJar, ['income-records:view', 'donations:view', 'shop-records:view']);
    expect((await adminIncome(getCurrentPeriod())).status).toBe(200);
  });
});
