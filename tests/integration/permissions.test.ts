import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { signInOldAdmin, tokenFor } from '../support/account';
import { startMemoryDatabase } from '../support/memory-database';

const cookieJar = new Map<string, string>();
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-forwarded-for': Math.random().toString() }),
  cookies: async () => ({
    get: (name: string) => (cookieJar.has(name) ? { value: cookieJar.get(name) } : undefined),
    set: (name: string, value: string) => cookieJar.set(name, value)
  })
}));
vi.mock('next/cache', () => ({ unstable_cache: (load: unknown) => load, revalidateTag: () => undefined }));
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('NOT_FOUND'); } }));
vi.mock('@/features/prayer-times/server/sun-times', () => ({ getMaghribTime: async () => null, getSunTimes: async () => null }));

import * as collectionApi from '@/app/api/admin/[collection]/route';
import * as recordApi from '@/app/api/admin/[collection]/[id]/route';
import * as deletedApi from '@/app/api/admin/deleted/route';
import * as historyApi from '@/app/api/admin/history/route';
import * as staffListApi from '@/app/api/admin/staff-list/route';
import * as staffRolesApi from '@/app/api/admin/staff-roles/route';
import * as usersApi from '@/app/api/admin/users/route';
import * as userApi from '@/app/api/admin/users/[id]/route';
import * as visibilityApi from '@/app/api/admin/visibility/route';
import { POST as login } from '@/app/api/auth/login/route';
import { GET as getHome } from '@/app/api/public/home/route';
import { GET as getProjectsApi } from '@/app/api/public/projects/route';
import { GET as getAttendance } from '@/app/api/public/staff-attendance/route';
import { POST as upload } from '@/app/api/upload/route';
import { resourceMap } from '@/features/admin/server/resource-map';
import { AdminUser, type StoredAdminUser } from '@/features/auth/models/AdminUser';
import { can, cleanPermissions, PRESETS, SECTION_ACTIONS, SECTIONS } from '@/features/auth/permissions';
import { authCookieName } from '@/features/auth/server/session';
import { getDonationRecords } from '@/features/public-site/server/public-data';
import { loadPublicPage } from '@/features/visibility/server/visibility';
import { connectToDatabase } from '@/server/db/connect';

let database: Awaited<ReturnType<typeof startMemoryDatabase>>;
const PASSWORD = 'a-long-made-up-password';

beforeAll(async () => {
  database = await startMemoryDatabase('masjid_test');
  process.env.TEST_MONGO_URI = database.uri;
  process.env.JWT_SECRET = 'only-for-tests-'.repeat(4);
  await connectToDatabase();
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
});
beforeEach(async () => {
  await Promise.all(Object.values(mongoose.models).map((model) => model.collection.deleteMany({})));
  cookieJar.set(authCookieName(), await signInOldAdmin(AdminUser));
});
afterAll(async () => {
  await mongoose.disconnect();
  await database?.stop();
});

const request = (method: string, body?: unknown, query = '') => new Request(`http://localhost/api${query}`, { method, ...(body ? { body: JSON.stringify(body) } : {}) });
const read = async (response: Response) => ({ status: response.status, body: await response.json() });
const at = <T extends object>(params: T) => ({ params: Promise.resolve(params) });
const list = async (collection: string) => read(await collectionApi.GET(request('GET'), at({ collection })));
const add = async (collection: string, body: object) => read(await collectionApi.POST(request('POST', body), at({ collection })));
const edit = async (collection: string, id: string, body: object) => read(await recordApi.PATCH(request('PATCH', body), at({ collection, id })));
const remove = async (collection: string, id: string) => read(await recordApi.DELETE(request('DELETE'), at({ collection, id })));
const addUser = async (user: object) => read(await usersApi.POST(request('POST', { name: 'U', email: 'user@example.test', accessLevel: 'limited', permissions: [], password: PASSWORD, ...user })));
const changeUser = async (id: string, changes: object) => read(await userApi.PATCH(request('PATCH', changes), at({ id })));
const signIn = async (email: string, password = PASSWORD) => (await login(request('POST', { email, password }))).status;

/** Creates a limited user and continues as that user. */
async function becomeUserWith(...permissions: string[]) {
  const { body } = await addUser({ permissions });
  cookieJar.set(authCookieName(), await tokenFor((await AdminUser.findById(body.item.id).lean<StoredAdminUser>())!));
  return body.item.id as string;
}

const income = { title: 'A', source: 'S', amount: 100, date: '2026-08-05', month: 8, year: 2026 };
const timetable = { dateKey: '2026-08-01', fajr: '5:00 AM', zohar: '1:30 PM', asr: '5:00 PM', isha: '8:30 PM', juma: '1:45 PM' };

describe('permission rules', () => {
  it('adds "view" to any other permission and drops unknown ones', () => {
    expect(cleanPermissions(['shop-records:edit', 'nonsense', 'users:edit', 'settings:delete'])).toEqual(['shop-records:view', 'shop-records:edit']);
  });
  it('lets the Imam preset touch prayer times only', () => {
    const imam = { isSuper: false, permissions: PRESETS.imam };
    const allowed = SECTIONS.flatMap((section) => SECTION_ACTIONS[section].filter((action) => can(imam, section, action)).map((action) => `${section}:${action}`));
    expect(allowed).toEqual(['prayer-times:view', 'prayer-times:add', 'prayer-times:edit']);
  });
  it('has a permission for every kind of record', () => {
    expect(SECTIONS).toEqual(expect.arrayContaining(Object.keys(resourceMap)));
  });
});

describe('enforcement on the server', () => {
  it('an account from before permissions existed can do everything', async () => {
    expect((await read(await usersApi.GET())).body.items).toMatchObject([{ accessLevel: 'super', disabled: false }]);
    expect((await add('income-records', income)).status).toBe(201);
  });

  it('a user without permissions is refused everywhere, for every kind of record', async () => {
    await becomeUserWith('prayer-times:view');
    const id = '507f1f77bcf86cd799439012';
    for (const collection of Object.keys(resourceMap).filter((key) => key !== 'prayer-times')) {
      const results = await Promise.all([list(collection), add(collection, {}), edit(collection, id, {}), remove(collection, id)]);
      expect(results.map((result) => result.status), collection).toEqual([403, 403, 403, 403]);
    }
    const others = await Promise.all([
      historyApi.GET(request('GET')), staffListApi.GET(), staffRolesApi.GET(), staffRolesApi.POST(request('POST', { name: 'X' })),
      usersApi.GET(), usersApi.POST(request('POST', {})), userApi.PATCH(request('PATCH', {}), at({ id })),
      visibilityApi.GET(), visibilityApi.PUT(request('PUT', { hidden: [] })), upload(request('POST', {})),
      deletedApi.POST(request('POST', { resource: 'income-records', group: 'a'.repeat(24) }))
    ]);
    expect(others.map((response) => response.status)).toEqual(others.map(() => 403));
    expect((await read(await deletedApi.GET())).body.items).toEqual([]);
  });

  it('checks each action on its own', async () => {
    const { body: { item } } = await add('income-records', income);
    await becomeUserWith('income-records:add');
    expect((await list('income-records')).status).toBe(200);
    expect((await add('income-records', income)).status).toBe(201);
    expect((await edit('income-records', item._id, { amount: 1 })).status).toBe(403);
    expect((await remove('income-records', item._id)).status).toBe(403);
  });

  it.each([
    ['shop-records', { shopName: 'Shop 1', ownerName: 'T', buyDate: '2020-01-01', monthlyRent: 5000, paymentAmount: 1000, month: 8, year: 2026 }],
    ['staff-records', { staffName: 'A', role: 'Imam', dateKey: '2026-08-01', fajrAttendance: 'Present' }],
    ['prayer-times', timetable]
  ])('saving an entry of %s that exists needs "edit", and a new one needs "add"', async (collection, record) => {
    await add(collection, record);
    const id = await becomeUserWith(`${collection}:add`);
    expect((await add(collection, record)).status).toBe(403);
    await AdminUser.updateOne({ _id: id }, { permissions: [`${collection}:view`, `${collection}:edit`] });
    expect((await add(collection, record)).status).toBe(200);
    expect((await add(collection, { ...record, dateKey: '2026-08-09', month: 9 })).status).toBe(403);
  });

  it('shows deleted records and history only for the sections of the user', async () => {
    for (const [collection, record] of [['income-records', income], ['prayer-times', timetable]] as const) {
      const { body } = await add(collection, record);
      await remove(collection, body.item._id);
    }
    await becomeUserWith('income-records:restore', 'history:view');
    expect((await read(await deletedApi.GET())).body.items.map((item: { resource: string }) => item.resource)).toEqual(['income-records']);
    const resources = async (query = '') => new Set((await read(await historyApi.GET(request('GET', undefined, query)))).body.items.map((item: { resource: string }) => item.resource));
    expect(await resources()).toEqual(new Set(['income-records']));
    expect(await resources('?resource=prayer-times')).toEqual(new Set());
    expect(await resources('?resource=admin-users')).toEqual(new Set());
  });
});

describe('accounts', () => {
  it('a disabled user is signed out at once and cannot sign in; enabling does not revive the old session', async () => {
    const superToken = cookieJar.get(authCookieName())!;
    const id = await becomeUserWith('income-records:view');
    const userToken = cookieJar.get(authCookieName())!;
    expect((await list('income-records')).status).toBe(200);

    cookieJar.set(authCookieName(), superToken);
    expect((await changeUser(id, { disabled: true })).status).toBe(200);
    expect(await signIn('user@example.test')).toBe(401);
    cookieJar.set(authCookieName(), userToken);
    expect((await list('income-records')).status).toBe(401);

    cookieJar.set(authCookieName(), superToken);
    await changeUser(id, { disabled: false });
    cookieJar.set(authCookieName(), userToken);
    expect((await list('income-records')).status).toBe(401);
    expect(await signIn('user@example.test')).toBe(200);
    expect((await list('income-records')).status).toBe(200);
  });

  it('a new permission works without signing in again', async () => {
    const superToken = cookieJar.get(authCookieName())!;
    const id = await becomeUserWith('income-records:view');
    const userToken = cookieJar.get(authCookieName())!;
    cookieJar.set(authCookieName(), superToken);
    await changeUser(id, { permissions: ['donations:view'] });
    cookieJar.set(authCookieName(), userToken);
    expect((await list('income-records')).status).toBe(403);
    expect((await list('donations')).status).toBe(200);
  });

  it('never removes the last super admin, and nobody can limit themselves', async () => {
    const own = '507f1f77bcf86cd799439011';
    expect((await changeUser(own, { disabled: true })).status).toBe(409);
    expect((await changeUser(own, { accessLevel: 'limited' })).status).toBe(409);
    const { body: { item: second } } = await addUser({ accessLevel: 'super' });

    // Both super admins remove each other at the same moment.
    const [a, b] = await Promise.all((await AdminUser.find().lean<StoredAdminUser[]>()).map((user) => ({ id: user._id.toString(), email: user.email, name: user.name, isSuper: true, permissions: [] })));
    const { updateUser } = await import('@/features/users/server/user-service');
    const results = await Promise.allSettled([updateUser(a.id, { disabled: true }, b), updateUser(b.id, { accessLevel: 'limited' }, a)]);
    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(await AdminUser.countDocuments({ disabled: { $ne: true }, accessLevel: { $ne: 'limited' } })).toBe(1);
    expect(second.accessLevel).toBe('super');
  });

  it('a new password signs out other sessions but keeps your own', async () => {
    const oldToken = cookieJar.get(authCookieName())!;
    expect((await changeUser('507f1f77bcf86cd799439011', { password: PASSWORD })).status).toBe(200);
    expect((await list('donations')).status).toBe(200);
    cookieJar.set(authCookieName(), oldToken);
    expect((await list('donations')).status).toBe(401);
    expect(await signIn('admin@example.test')).toBe(200);
  });

  it('an older version of the site cannot be entered by limited or disabled accounts', async () => {
    const { body: { item } } = await addUser({ permissions: ['donations:view'] });
    const hash = async () => (await AdminUser.findById(item.id).lean<StoredAdminUser>())!.passwordHash;
    const oldSiteAccepts = async () => bcrypt.compare(PASSWORD, await hash());
    expect(await oldSiteAccepts()).toBe(false);
    await changeUser(item.id, { accessLevel: 'super' });
    expect(await oldSiteAccepts()).toBe(true);
    await changeUser(item.id, { disabled: true });
    expect(await oldSiteAccepts()).toBe(false);
  });

  it('never sends password hashes, and records changes without them', async () => {
    const created = await addUser({ permissions: ['donations:view'] });
    await changeUser(created.body.item.id, { password: 'another-made-up-password' });
    const users = await read(await usersApi.GET());
    const history = await read(await historyApi.GET(request('GET', undefined, '?resource=admin-users')));
    expect(history.body.items).toHaveLength(2);
    expect(JSON.stringify([created, users, history])).not.toMatch(/\$2[aby]\$|made-up-password|passwordHash/);
  });

  it('refuses a short password and an email that is taken', async () => {
    expect((await addUser({ password: 'short' })).status).toBe(400);
    expect((await addUser({ email: 'ADMIN@example.test' })).status).toBe(409);
  });
});

describe('what visitors see', () => {
  const hide = async (...hidden: string[]) => read(await visibilityApi.PUT(request('PUT', { hidden })));

  it('shows everything until something is hidden', async () => {
    await add('donations', { ...income, donorName: 'D', type: 'Friday' });
    expect(await loadPublicPage('donations', getDonationRecords)).toHaveLength(1);
  });

  it('a hidden page does not exist, and its figures and records are not sent anywhere', async () => {
    expect((await hide('projects', 'shop', 'home-staff')).status).toBe(200);
    await expect(loadPublicPage('projects', async () => [])).rejects.toThrow('NOT_FOUND');
    await expect(getProjectsApi()).rejects.toThrow('NOT_FOUND');
    expect((await getAttendance()).status).toBe(404);
    const home = await read(await getHome());
    expect(home).toMatchObject({ status: 200, body: { ok: true, projects: null } });
    expect(Object.keys(home.body.metrics).sort()).toEqual(['totalDonation', 'totalFitrah', 'totalIncome', 'yearlyExpense']);
    expect((await hide()).status).toBe(200);
    expect(await loadPublicPage('projects', async () => ['x'])).toEqual(['x']);
  });

  it('refuses unknown parts', async () => {
    expect((await hide('admin')).status).toBe(400);
  });
});
