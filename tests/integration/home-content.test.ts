import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { signInOldAdmin, tokenFor } from '../support/account';
import { startMemoryDatabase } from '../support/memory-database';

const cookieJar = new Map<string, string>();
const cleared: string[] = [];
vi.mock('next/headers', () => ({
  headers: async () => new Headers(),
  cookies: async () => ({ get: (name: string) => (cookieJar.has(name) ? { value: cookieJar.get(name) } : undefined), set: () => undefined })
}));
vi.mock('next/cache', () => ({ unstable_cache: (load: unknown) => load, revalidateTag: (tag: string) => cleared.push(tag) }));
vi.mock('@/server/run-later', () => ({ runLater: () => undefined }));
vi.mock('@/features/prayer-times/server/sun-times', () => ({ getMaghribTime: async () => null, getSunTimes: async () => ({ maghrib: '17:52', sunrise: '07:16' }) }));

import * as contentApi from '@/app/api/admin/home-content/[part]/route';
import * as historyApi from '@/app/api/admin/history/route';
import { GET as getAttendance } from '@/app/api/public/staff-attendance/route';
import * as visibilityApi from '@/app/api/admin/visibility/route';
import { AdminUser } from '@/features/auth/models/AdminUser';
import { authCookieName } from '@/features/auth/server/session';
import { getHomeData, listShownSections } from '@/features/home/server/home-data';
import { StaffRecord } from '@/features/staff/models/StaffRecord';
import { SiteVisibility } from '@/features/visibility/models/SiteVisibility';
import { MOVABLE_SECTIONS } from '@/features/visibility/public-parts';
import { getTodayKey } from '@/lib/calculations';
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
  vi.unstubAllEnvs();
  cleared.length = 0;
  await Promise.all(Object.values(mongoose.models).map((model) => model.collection.deleteMany({})));
  cookieJar.set(authCookieName(), await signInOldAdmin(AdminUser));
});
afterAll(async () => {
  await mongoose.disconnect();
  await database?.stop();
});

const at = (part: string) => ({ params: Promise.resolve({ part }) });
const read = async (response: Response) => ({ status: response.status, body: await response.json() });
const get = async (part: string) => read(await contentApi.GET(new Request('http://localhost/'), at(part)));
const save = async (part: string, values: unknown) => read(await contentApi.PATCH(new Request('http://localhost/', { method: 'PATCH', body: JSON.stringify(values) }), at(part)));
const layout = async (body: object) => read(await visibilityApi.PUT(new Request('http://localhost/', { method: 'PUT', body: JSON.stringify(body) })));
const history = async (resource = '') => (await read(await historyApi.GET(new Request(`http://localhost/?resource=${resource}`)))).body.items;

async function becomeUserWith(...permissions: string[]) {
  const user = await AdminUser.create({ name: 'U', email: 'user@example.test', passwordHash: 'x', role: 'admin', accessLevel: 'limited', permissions });
  cookieJar.set(authCookieName(), await tokenFor(user.toObject() as never));
}

const donate = { easypaisaTitle: 'Test Masjid', easypaisaNumber: '0300 0000000' };

describe('attendance of today for visitors', () => {
  it('sends "later" for prayers still to come, although all are saved', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-12-29T02:00:00+05:00') });
    const response = await read(await getAttendance());
    vi.useRealTimers();
    expect(response.status).toBe(200);
    expect(response.body.roles.length).toBeGreaterThan(0);
    for (const role of response.body.roles) expect(new Set(Object.values(role.prayers))).toEqual(new Set(['Later']));
  });
});

describe('who may write what', () => {
  it('lets an admin with the permission write the texts, and nobody else', async () => {
    await becomeUserWith('home-content:edit', 'home-content:view');
    expect((await save('madrasa', { textEn: 'Text', textUr: 'متن' })).status).toBe(200);
    expect((await get('madrasa')).body.values).toEqual({ textEn: 'Text', textUr: 'متن' });
    await AdminUser.updateOne({ email: 'user@example.test' }, { permissions: ['home-content:view'] });
    expect((await get('madrasa')).status).toBe(200);
    expect((await save('madrasa', { textEn: 'Other' })).status).toBe(403);
    await AdminUser.updateOne({ email: 'user@example.test' }, { permissions: ['prayer-times:edit'] });
    expect((await get('madrasa')).status).toBe(403);
    cookieJar.clear();
    expect((await get('madrasa')).status).toBe(401);
    expect((await save('donate', donate)).status).toBe(401);
  });

  it('keeps the donation accounts to super admins, also in the history', async () => {
    expect((await save('donate', donate)).status).toBe(200);
    await becomeUserWith('home-content:view', 'home-content:edit', 'settings:edit', 'history:view');
    expect((await get('donate')).status).toBe(403);
    expect((await save('donate', donate)).status).toBe(403);
    expect(await history()).toEqual([]);
    expect(await history('donate-accounts')).toEqual([]);
  });

  it('refuses unknown parts, unknown days and wrong numbers', async () => {
    expect((await get('nonsense')).status).toBe(404);
    expect((await save('islamic-date', { hijriOffset: 3, hijriMonth: '1448-07' })).status).toBe(400);
    expect((await save('islamic-date', { hijriOffset: 1, hijriMonth: '1448-13' })).status).toBe(400);
    expect((await save('visit', { mapUrl: 'javascript:alert(1)' })).status).toBe(400);
    expect((await save('madrasa', { textEn: 'A', linkUrl: 'javascript:alert(1)' })).status).toBe(400);
    const wrong = await save('donate', { ...donate, easypaisaNumber: '12345' });
    expect(wrong.status).toBe(400);
    expect(wrong.body.details.fieldErrors).toHaveProperty('easypaisaNumber');
    expect(await history()).toEqual([]);
  });
});

it('writes every change of the donation accounts to the history, with the old and the new number', async () => {
  await save('donate', donate);
  await save('donate', { ...donate, easypaisaNumber: '0311 1111111' });
  await save('donate', { ...donate, easypaisaNumber: '0311-1111111' });
  const lines = await history('donate-accounts');
  expect(lines.map((line: { action: string }) => line.action)).toEqual(['update', 'create']);
  expect(lines[0].changes).toEqual([{ field: 'easypaisaNumber', before: '03000000000', after: '03111111111' }]);
  expect(cleared).toContain('public-home-content');
});

describe('what the Home page shows', () => {
  const shown = async () => listShownSections(await getHomeData('en'));
  const asLiveSite = () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.stubEnv('MONGO_URI', database.uri);
  };

  it('hides every section without real content on the live site, and shows samples elsewhere', async () => {
    expect(await shown()).toEqual(expect.arrayContaining(['home-madrasa', 'home-donate', 'home-history', 'home-services']));
    asLiveSite();
    expect(await shown()).toEqual(['home-today', 'home-totals']);
    expect((await getHomeData('en')).donate).toBeNull();
    await save('donate', donate);
    await save('history', { textUr: 'اصل متن' });
    expect(await shown()).toEqual(['home-today', 'home-totals', 'home-donate', 'home-history']);
  });

  it('brings back the staff of today, and lets a super admin hide them', async () => {
    expect(await shown()).not.toContain('home-staff');
    await StaffRecord.create({ staffName: 'Test Imam', role: 'Imam', dateKey: getTodayKey(), fajrAttendance: 'Absent', zoharAttendance: 'Present' });
    expect((await getHomeData('en')).staff).toMatchObject([{ role: 'Imam', staffName: 'Test Imam', prayers: { fajr: 'Absent', zohar: 'Present' } }]);
    expect(await shown()).toContain('home-staff');
    await layout({ hidden: ['home-staff'] });
    expect(await shown()).not.toContain('home-staff');
    expect((await getHomeData('en')).staff).toBeNull();
  });

  it('moves the Islamic date by the saved days', async () => {
    expect((await getHomeData('en')).hijri).toBeNull();
    await save('islamic-date', { hijriOffset: -1, hijriMonth: '1448-07' });
    expect((await getHomeData('en')).hijri).toEqual({ hijriOffset: -1, hijriMonth: '1448-07' });
  });

  it('follows the saved order, which an old hidden list does not touch', async () => {
    // As the document was before the order existed.
    await SiteVisibility.collection.insertOne({ _id: 'site' as never, hidden: ['home-gallery'] });
    expect((await getHomeData('en')).order).toEqual([...MOVABLE_SECTIONS]);
    const homeOrder = [...MOVABLE_SECTIONS].reverse();
    expect((await layout({ hidden: [], homeOrder })).body.homeOrder).toEqual(homeOrder);
    await layout({ hidden: ['shop'] });
    expect((await getHomeData('en')).order).toEqual(homeOrder);
    expect((await layout({ hidden: [], homeOrder: homeOrder.slice(1) })).status).toBe(400);
    expect((await layout({ hidden: [], homeOrder: [...homeOrder.slice(1), homeOrder[1]] })).status).toBe(400);
    const lines = await history('visibility');
    expect(lines.at(-1).changes.map((change: { field: string }) => change.field).sort()).toEqual(['hidden', 'homeOrder']);
  });
});
