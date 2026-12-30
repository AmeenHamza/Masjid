import { randomBytes } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { tokenFor } from '../support/account';
import { startMemoryDatabase } from '../support/memory-database';

const cookieJar = new Map<string, string>();
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-forwarded-for': Math.random().toString() }),
  cookies: async () => ({
    get: (name: string) => (cookieJar.has(name) ? { value: cookieJar.get(name) } : undefined),
    set: (name: string, value: string) => cookieJar.set(name, value)
  })
}));
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('NOT_FOUND'); } }));

import RecoverPage from '@/app/[locale]/admin/recover/page';
import * as api from '@/app/api/admin/recover/route';
import { POST as login } from '@/app/api/auth/login/route';
import { AdminUser, type StoredAdminUser } from '@/features/auth/models/AdminUser';
import { hashPassword } from '@/features/auth/server/password';
import { authCookieName, getServerSession } from '@/features/auth/server/session';
import { AuditLog } from '@/features/history/models/AuditLog';
import { UsedRecoveryKey } from '@/features/recovery/models/UsedRecoveryKey';
import { connectToDatabase } from '@/server/db/connect';
import { VisitorLimit } from '@/server/db/visitor-limit';

let database: Awaited<ReturnType<typeof startMemoryDatabase>>;
let key = '';
/** Everything that was answered or logged during a test. */
let seen: string[] = [];
const OLD_PASSWORD = 'an-old-made-up-password';
const NEW_PASSWORD = 'a-new-made-up-password';

beforeAll(async () => {
  database = await startMemoryDatabase('masjid_test');
  process.env.TEST_MONGO_URI = database.uri;
  process.env.JWT_SECRET = 'only-for-tests-'.repeat(4);
  await connectToDatabase();
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
});
beforeEach(async () => {
  await Promise.all(Object.values(mongoose.models).map((model) => model.collection.deleteMany({})));
  cookieJar.clear();
  seen = [];
  key = process.env.ADMIN_RECOVERY_KEY = randomBytes(32).toString('hex');
  for (const method of ['log', 'info', 'warn', 'error', 'debug'] as const) vi.spyOn(console, method).mockImplementation((...parts) => { seen.push(parts.map((part) => (part instanceof Error ? part.stack : JSON.stringify(part))).join(' ')); });
});
afterEach(async () => {
  vi.restoreAllMocks();
  const stored = await Promise.all(Object.values(mongoose.models).map((model) => model.collection.find().toArray()));
  const everything = seen.join('\n') + JSON.stringify(stored);
  for (const secret of [key, NEW_PASSWORD, OLD_PASSWORD]) expect(everything).not.toContain(secret);
});
afterAll(async () => {
  delete process.env.ADMIN_RECOVERY_KEY;
  await mongoose.disconnect();
  await database?.stop();
});

const request = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('https://masjid.test/api/admin/recover', { method: 'POST', body: JSON.stringify(body), headers: { host: 'masjid.test', origin: 'https://masjid.test', 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.1', ...headers } });
async function recover(body: object, headers?: Record<string, string>) {
  const response = await api.POST(request({ key, ...body }, headers));
  const text = await response.text();
  seen.push(text, JSON.stringify([...response.headers]));
  expect(response.headers.get('cache-control')).toBe('no-store');
  return { status: response.status, body: text ? JSON.parse(text) : null };
}
const create = (more: object = {}, headers?: Record<string, string>) => recover({ action: 'create', name: 'Owner', email: 'owner@example.test', password: NEW_PASSWORD, ...more }, headers);
const reset = (email: string, more: object = {}) => recover({ action: 'reset', email, password: NEW_PASSWORD, ...more });
const signIn = async (email: string, password: string) => (await login(new Request('http://localhost', { method: 'POST', body: JSON.stringify({ email, password }) }))).status;
const find = async (email: string) => (await AdminUser.findOne({ email }).lean<StoredAdminUser>())!;
async function addAccount(email: string, more: { accessLevel?: 'limited'; disabled?: boolean; permissions?: string[] } = {}) {
  // Past Mongoose, the way old accounts were stored.
  await AdminUser.collection.insertOne({ name: 'Old', email, passwordHash: await hashPassword(OLD_PASSWORD, more), role: 'admin', ...more });
  return await find(email);
}

describe('when recovery is off', () => {
  it.each([
    ['missing', undefined], ['empty', ''], ['short', 'k3J9x'.repeat(6) + 'Q'], ['an example', 'replace-with-a-long-random-recovery-key-1234'], ['repeated', 'abcd'.repeat(12)], ['the login secret', 'only-for-tests-'.repeat(4)]
  ])('with a key that is %s, page and API do not exist', async (_name, value) => {
    if (value === undefined) delete process.env.ADMIN_RECOVERY_KEY; else process.env.ADMIN_RECOVERY_KEY = value;
    const answer = await create({ key: value ?? '' });
    expect(answer).toEqual({ status: 404, body: null });
    await expect(RecoverPage({ params: Promise.resolve({ locale: 'en' }) })).rejects.toThrow('NOT_FOUND');
    expect(await AdminUser.countDocuments()).toBe(0);
  });
  it('only ever answers POST', () => {
    for (const method of ['GET', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] as const) expect(api[method]().status).toBe(404);
  });
});

describe('creating a super admin', () => {
  it('works once, signs nobody in and is in the activity log', async () => {
    expect(await create({ email: ' Owner@Example.TEST ' })).toEqual({ status: 200, body: { ok: true, email: 'owner@example.test' } });
    expect(cookieJar.size).toBe(0);
    expect(await find('owner@example.test')).toMatchObject({ accessLevel: 'super', name: 'Owner' });
    expect(await signIn('owner@example.test', NEW_PASSWORD)).toBe(200);
    const [entry] = await AuditLog.find().lean<Array<Record<string, unknown>>>();
    expect(entry).toMatchObject({ adminEmail: 'Admin recovery', action: 'create', resource: 'admin-users', label: 'Owner' });

    const used = await create({ email: 'second@example.test' });
    const wrong = await create({ key: randomBytes(32).toString('hex'), email: 'second@example.test' });
    expect(used).toEqual({ status: 401, body: { ok: false, problem: 'refused' } });
    expect(wrong).toEqual(used);
    expect(await AdminUser.countDocuments()).toBe(1);
    expect(await UsedRecoveryKey.countDocuments()).toBe(1);

    key = process.env.ADMIN_RECOVERY_KEY = randomBytes(32).toString('hex');
    expect((await create({ email: 'second@example.test' })).status).toBe(200);
  });

  it('lets only one of many requests at the same moment succeed', async () => {
    const answers = await Promise.all(Array.from({ length: 5 }, (_, i) => create({ email: `owner${i}@example.test` })));
    expect(answers.filter(({ status }) => status === 200)).toHaveLength(1);
    expect(answers.filter(({ status }) => status === 401)).toHaveLength(4);
    expect(await AdminUser.countDocuments()).toBe(1);
    expect(await AuditLog.countDocuments()).toBe(1);
  });

  it('does not use up the key when it fails', async () => {
    await addAccount('old@example.test');
    expect(await create({ password: 'too-short' })).toEqual({ status: 400, body: { ok: false, problem: 'invalid' } });
    expect((await create({ password: 'x'.repeat(73) })).status).toBe(400);
    expect(await create({ email: 'OLD@example.test' })).toEqual({ status: 409, body: { ok: false, problem: 'emailTaken' } });
    // Fails after the key was marked as used, inside the same transaction.
    const broken = vi.spyOn(AuditLog, 'create').mockRejectedValueOnce(new Error(`secret ${NEW_PASSWORD}`));
    expect(await create()).toEqual({ status: 503, body: { ok: false, problem: 'failed' } });
    broken.mockRestore();
    expect(await UsedRecoveryKey.countDocuments()).toBe(0);
    expect(await AdminUser.countDocuments()).toBe(1);
    expect((await create()).status).toBe(200);
  });
});

describe('a new password for an existing admin', () => {
  it('replaces the old one and ends old sessions, and nothing else', async () => {
    const before = await addAccount('old@example.test');
    const other = await addAccount('other@example.test');
    cookieJar.set(authCookieName(), await tokenFor(before));
    expect(await getServerSession()).not.toBeNull();
    expect((await reset('OLD@Example.test')).status).toBe(200);
    expect(await getServerSession()).toBeNull();
    expect(await signIn('old@example.test', OLD_PASSWORD)).toBe(401);
    expect(await signIn('old@example.test', NEW_PASSWORD)).toBe(200);
    expect(await find('old@example.test')).toMatchObject({ name: 'Old', sessionVersion: 1 });
    expect(await find('other@example.test')).toEqual(other);
    expect(await AuditLog.findOne().lean()).toMatchObject({ adminEmail: 'Admin recovery', action: 'update', changes: [{ field: 'password', after: '••••••' }] });
    expect((await reset('old@example.test')).status).toBe(401);
  });

  it('names the accounts for an unknown email, but only to someone with the key', async () => {
    await addAccount('old@example.test');
    await addAccount('gone@example.test', { disabled: true });
    const unknown = await reset('nobody@example.test');
    expect(unknown).toEqual({ status: 422, body: { ok: false, problem: 'unknownEmail', accounts: [{ email: 'old@example.test', accessLevel: 'super', disabled: false }, { email: 'gone@example.test', accessLevel: 'super', disabled: true }] } });
    const refused = { status: 401, body: { ok: false, problem: 'refused' } };
    expect(await reset('nobody@example.test', { key: 'wrong' })).toEqual(refused);
    expect(await reset('old@example.test', { key: 'wrong' })).toEqual(refused);
    expect(await reset('old@example.test', { key: 'wrong', password: 'short' })).toEqual(refused);
    expect(await reset('old@example.test', { key: { $ne: null } })).toEqual(refused);
    expect((await reset('old@example.test')).status).toBe(200);
  });

  it('leaves a disabled account as it is, says so and keeps the key', async () => {
    const before = await addAccount('gone@example.test', { disabled: true });
    expect(await reset('gone@example.test')).toEqual({ status: 409, body: { ok: false, problem: 'disabled' } });
    expect(await find('gone@example.test')).toEqual(before);
    expect(await UsedRecoveryKey.countDocuments()).toBe(0);
  });

  it('asks first for a limited user, and never gives them more access', async () => {
    await addAccount('imam@example.test', { accessLevel: 'limited', permissions: ['prayer-times:view'] });
    expect(await reset('imam@example.test')).toEqual({ status: 409, body: { ok: false, problem: 'limited' } });
    expect((await reset('imam@example.test', { acceptLimited: true })).status).toBe(200);
    const after = await find('imam@example.test');
    expect(after).toMatchObject({ accessLevel: 'limited', permissions: ['prayer-times:view'] });
    expect(after.passwordHash).toMatch(/^restricted:/);
  });
});

describe('protection', () => {
  const wrong = (address: string) => create({ key: 'wrong' }, { 'x-forwarded-for': address });

  it('allows five wrong tries per address, also at the same moment, and then refuses even the right key', async () => {
    const statuses = (await Promise.all(Array.from({ length: 9 }, () => wrong('203.0.113.7')))).map(({ status }) => status);
    expect(statuses.filter((status) => status === 401)).toHaveLength(5);
    expect(statuses.filter((status) => status === 429)).toHaveLength(4);
    expect(await create({}, { 'x-forwarded-for': '203.0.113.7' })).toEqual({ status: 429, body: { ok: false, problem: 'tooMany' } });
    expect((await create({}, { 'x-forwarded-for': '203.0.113.8' })).status).toBe(200);
    expect(JSON.stringify(await VisitorLimit.find().lean())).not.toContain('203.0.113');
  });

  it('allows twenty wrong tries from everybody together', async () => {
    for (let i = 0; i < 20; i += 1) expect((await wrong(`198.51.100.${i}`)).status).toBe(401);
    expect((await wrong('198.51.100.99')).status).toBe(429);
    expect((await create({}, { 'x-forwarded-for': '198.51.100.98' })).status).toBe(429);
    expect(await AdminUser.countDocuments()).toBe(0);
  });

  it('does not count tries with the right key', async () => {
    for (let i = 0; i < 8; i += 1) expect((await create({ password: 'short' })).status).toBe(400);
  });

  it('refuses requests from other sites', async () => {
    const foreign: Array<Record<string, string>> = [{ origin: 'https://evil.test' }, { origin: 'null' }, { origin: '' }, { 'sec-fetch-site': 'cross-site' }, { 'sec-fetch-site': 'same-site' }, { 'content-type': 'text/plain' }];
    for (const headers of foreign) expect((await create({}, headers)).status, JSON.stringify(headers)).toBe(403);
    expect((await create({}, { 'sec-fetch-site': 'same-origin' })).status).toBe(200);
  });

  it('refuses everybody when the database cannot count', async () => {
    vi.spyOn(VisitorLimit, 'findOneAndUpdate').mockImplementation(() => { throw new Error(`lost ${key}`); });
    expect(await create()).toEqual({ status: 503, body: { ok: false, problem: 'failed' } });
    expect(await AdminUser.countDocuments()).toBe(0);
  });
});
