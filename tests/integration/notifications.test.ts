import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { signInOldAdmin, tokenFor } from '../support/account';
import { startMemoryDatabase } from '../support/memory-database';

const { cookieJar, sendNotification, later } = vi.hoisted(() => ({
  cookieJar: new Map<string, string>(),
  sendNotification: vi.fn(),
  later: [] as Promise<unknown>[]
}));
vi.mock('web-push', () => ({ sendNotification }));
vi.mock('@/server/run-later', () => ({ runLater: (_name: string, work: () => Promise<unknown>) => later.push(work()) }));
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-forwarded-for': Math.random().toString() }),
  cookies: async () => ({ get: (name: string) => (cookieJar.has(name) ? { value: cookieJar.get(name) } : undefined) })
}));
vi.mock('next/cache', () => ({ unstable_cache: (load: unknown) => load, revalidateTag: () => undefined }));
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('NOT_FOUND'); } }));

import * as collectionApi from '@/app/api/admin/[collection]/route';
import * as recordApi from '@/app/api/admin/[collection]/[id]/route';
import * as adminApi from '@/app/api/admin/notifications/route';
import * as publicApi from '@/app/api/public/push/route';
import { getAnnouncements } from '@/features/announcements/server/public-announcements';
import { AdminUser, type StoredAdminUser } from '@/features/auth/models/AdminUser';
import { authCookieName } from '@/features/auth/server/session';
import { PushMessage } from '@/features/notifications/models/PushMessage';
import { PushSubscription } from '@/features/notifications/models/PushSubscription';
import { isPushServer } from '@/features/notifications/server/push-service';
import { getTodayKey } from '@/lib/calculations';
import { connectToDatabase } from '@/server/db/connect';

let database: Awaited<ReturnType<typeof startMemoryDatabase>>;
const TODAY = getTodayKey();
const dayFromNow = (days: number) => new Date(Date.parse(TODAY) + days * 86_400_000).toISOString().slice(0, 10);

beforeAll(async () => {
  database = await startMemoryDatabase('masjid_test');
  Object.assign(process.env, { TEST_MONGO_URI: database.uri, JWT_SECRET: 'only-for-tests-'.repeat(4) });
  await connectToDatabase();
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
});
beforeEach(async () => {
  await Promise.allSettled(later);
  await Promise.all(Object.values(mongoose.models).map((model) => model.collection.deleteMany({})));
  Object.assign(process.env, { VAPID_PUBLIC_KEY: 'public', VAPID_PRIVATE_KEY: 'private', VAPID_SUBJECT: 'mailto:nobody@example.test' });
  cookieJar.set(authCookieName(), await signInOldAdmin(AdminUser));
  sendNotification.mockReset().mockResolvedValue({ statusCode: 201 });
  later.length = 0;
});
afterAll(async () => {
  // Work that goes on after the answer still uses the database.
  await Promise.allSettled(later);
  await mongoose.disconnect();
  await database?.stop();
});

const request = (method: string, body?: unknown) => new Request('http://localhost/api', { method, ...(body ? { body: JSON.stringify(body) } : {}) });
const save = (collection: string, body: unknown) => collectionApi.POST(request('POST', body), { params: Promise.resolve({ collection }) });
const change = (collection: string, id: string, body: unknown) => recordApi.PATCH(request('PATCH', body), { params: Promise.resolve({ collection, id }) });
const settled = () => Promise.all(later);

const subscription = (name: string, topics = ['announcements'], locale = 'en') => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/${name}`,
  keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) },
  topics,
  locale
});
const subscribe = (...args: Parameters<typeof subscription>) => publicApi.POST(request('POST', subscription(...args)));
const sent = () => sendNotification.mock.calls.map(([target, payload]) => ({ to: target.endpoint.split('/').pop(), ...JSON.parse(payload) }));

const message = { topic: 'announcements', titleEn: 'Made-up title', bodyEn: 'Text', titleUr: 'فرضی عنوان', bodyUr: 'متن', url: '/projects' };
const announcement = { style: 'Popup', titleEn: 'Made-up news', titleUr: 'فرضی خبر', startDate: TODAY, endDate: dayFromNow(3), active: true };
const times = { dateKey: '2026-12-01', fajr: '05:30', zohar: '13:15', asr: '16:30', isha: '20:00', juma: '13:30' };

describe('subscriptions of visitors', () => {
  it('stores, changes and removes a subscription', async () => {
    expect((await subscribe('a')).status).toBe(200);
    expect((await subscribe('a', ['ramadan', 'projects'], 'ur')).status).toBe(200);
    expect(await PushSubscription.find().lean()).toMatchObject([{ topics: ['ramadan', 'projects'], locale: 'ur' }]);
    expect((await publicApi.DELETE(request('DELETE', { endpoint: subscription('a').endpoint }))).status).toBe(200);
    expect(await PushSubscription.countDocuments()).toBe(0);
  });

  it('follows a browser to its new address and keeps the topics', async () => {
    await subscribe('old', ['ramadan'], 'ur');
    const { endpoint, keys } = subscription('new');
    expect((await publicApi.POST(request('POST', { endpoint, keys, replaces: subscription('old').endpoint }))).status).toBe(200);
    expect(await PushSubscription.find().lean()).toMatchObject([{ endpoint, topics: ['ramadan'], locale: 'ur' }]);
    expect((await publicApi.POST(request('POST', { endpoint, keys, replaces: subscription('unknown').endpoint }))).status).toBe(404);
  });

  it.each([
    ['http://fcm.googleapis.com/x', false],
    ['https://fcm.googleapis.com.evil.test/x', false],
    ['https://evil.test/fcm.googleapis.com', false],
    ['https://fcm.googleapis.com:8443/x', false],
    ['https://169.254.169.254/latest', false],
    ['nonsense', false],
    ['https://fcm.googleapis.com/fcm/send/x', true],
    ['https://updates.push.services.mozilla.com/wpush/v2/x', true],
    ['https://web.push.apple.com/x', true],
    ['https://wns2-by3p.notify.windows.com/w/?token=x', true]
  ])('knows the servers of browsers: %s', (address, expected) => {
    expect(Boolean(isPushServer(address))).toBe(expected);
  });

  it('refuses made-up addresses, unknown topics and no topics', async () => {
    const good = subscription('a');
    for (const bad of [{ ...good, endpoint: 'https://evil.test/x' }, { ...good, topics: ['money'] }, { ...good, topics: [] }, { ...good, keys: {} }, null]) {
      expect((await publicApi.POST(request('POST', bad ?? undefined))).status).toBe(400);
    }
    expect(await PushSubscription.countDocuments()).toBe(0);
  });

  it('is off until the keys are set', async () => {
    delete process.env.VAPID_PRIVATE_KEY;
    expect((await subscribe('a')).status).toBe(503);
    expect((await adminApi.POST(request('POST', message))).status).toBe(503);
    expect(await (await adminApi.GET()).json()).toMatchObject({ isSetUp: false });
  });
});

describe('sending', () => {
  it('reaches everybody who chose the topic, in their language', async () => {
    await Promise.all([subscribe('en'), subscribe('ur', ['announcements', 'ramadan'], 'ur'), subscribe('other', ['projects'])]);
    const response = await adminApi.POST(request('POST', message));
    expect(response.status).toBe(201);
    expect((await response.json()).message).toMatchObject({ delivered: 2, failed: 0, removed: 0 });
    expect(sent()).toHaveLength(2);
    expect(sent().find((item) => item.to === 'en')).toMatchObject({ title: 'Made-up title', body: 'Text', url: '/projects', language: 'en' });
    expect(sent().find((item) => item.to === 'ur')).toMatchObject({ title: 'فرضی عنوان', body: 'متن', language: 'ur' });
    expect(await (await adminApi.GET()).json()).toMatchObject({ subscribers: { announcements: 2, ramadan: 1, projects: 1 }, history: [{ delivered: 2, status: 'sent', isAutomatic: false }] });
  });

  it('forgets browsers that are gone, and those that fail five times in a row', async () => {
    await Promise.all([subscribe('gone'), subscribe('broken'), subscribe('fine')]);
    sendNotification.mockImplementation(async ({ endpoint }) => {
      if (endpoint.endsWith('gone')) throw Object.assign(new Error(), { statusCode: 410 });
      if (endpoint.endsWith('broken')) throw Object.assign(new Error(), { statusCode: 500 });
    });
    const send = async () => (await (await adminApi.POST(request('POST', message))).json()).message;
    expect(await send()).toMatchObject({ delivered: 1, failed: 1, removed: 1 });
    await PushSubscription.updateOne({ endpoint: /broken$/ }, { failures: 4 });
    expect(await send()).toMatchObject({ delivered: 1, failed: 0, removed: 1 });
    expect((await PushSubscription.find().lean()).map((item) => item.endpoint)).toEqual([subscription('fine').endpoint]);
  });

  it('checks the text and only opens pages of this site', async () => {
    for (const bad of [{ titleUr: '' }, { topic: 'x' }, { url: 'https://evil.test' }, { url: '//evil.test' }, { url: '/\\evil.test' }]) {
      expect((await adminApi.POST(request('POST', { ...message, ...bad }))).status).toBe(400);
    }
  });

  it('needs the permission', async () => {
    const [viewer, outsider] = await AdminUser.create([
      { name: 'Viewer', email: 'viewer@example.test', passwordHash: 'x', accessLevel: 'limited', permissions: ['notifications:view'] },
      { name: 'Imam', email: 'imam@example.test', passwordHash: 'x', accessLevel: 'limited', permissions: ['prayer-times:view'] }
    ]) as unknown as StoredAdminUser[];
    cookieJar.set(authCookieName(), await tokenFor(viewer));
    expect([(await adminApi.GET()).status, (await adminApi.POST(request('POST', message))).status]).toEqual([200, 403]);
    cookieJar.set(authCookieName(), await tokenFor(outsider));
    expect((await adminApi.GET()).status).toBe(403);
    cookieJar.clear();
    expect((await adminApi.GET()).status).toBe(401);
  });
});

describe('messages sent by themselves', () => {
  it('tells only the prayer times that are new on the site', async () => {
    await subscribe('a', ['prayer-times']);
    await save('prayer-times', times);
    await settled();
    expect(sent()).toHaveLength(0);

    await save('prayer-times', { ...times, dateKey: '2026-12-10', zohar: '13:30' });
    await settled();
    expect(sent()).toMatchObject([{ title: 'Prayer times have changed', body: 'Zohar 1:30 PM', tag: 'prayer-times' }]);

    await save('prayer-times', { ...times, dateKey: '2026-12-10', zohar: '13:30', notes: 'only a note' });
    await settled();
    expect(sent()).toHaveLength(1);
  });

  it('announces an announcement once, when visitors can see it', async () => {
    await subscribe('a');
    const later = await save('announcements', { ...announcement, startDate: dayFromNow(1) });
    const off = await save('announcements', { ...announcement, active: false });
    await settled();
    expect([later.status, off.status, sent().length]).toEqual([201, 201, 0]);

    const { item } = await off.json();
    await change('announcements', item._id, { active: true });
    await settled();
    await change('announcements', item._id, { titleEn: 'Made-up news, corrected' });
    await settled();
    expect(sent()).toMatchObject([{ title: 'Made-up news' }]);
    expect(await PushMessage.find().lean()).toMatchObject([{ isAutomatic: true, delivered: 1 }]);
  });

  it('announces a new project, but not a later change of it', async () => {
    await subscribe('a', ['projects'], 'ur');
    const { item } = await (await save('projects', { title: 'Made-up roof', description: 'x', status: 'Upcoming' })).json();
    await settled();
    await change('projects', item._id, { collectedAmount: 5 });
    await settled();
    expect(sent()).toMatchObject([{ title: 'نیا منصوبہ: Made-up roof', url: '/projects' }]);
  });
});

describe('announcements on the site', () => {
  it('shows only what is running today, in the language of the visitor', async () => {
    await save('announcements', { ...announcement, amount: 5000, buttonEn: 'Open', buttonLink: '/donations' });
    await save('announcements', { ...announcement, titleEn: 'Over', startDate: dayFromNow(-5), endDate: dayFromNow(-1) });
    await save('announcements', { ...announcement, titleEn: 'Not yet', startDate: dayFromNow(1) });
    await save('announcements', { ...announcement, titleEn: 'Off', active: false });
    expect(await getAnnouncements('en')).toMatchObject([{ title: 'Made-up news', button: { label: 'Open', href: '/donations' }, from: TODAY }]);
    expect((await getAnnouncements('ur'))[0]).toMatchObject({ title: 'فرضی خبر', button: { label: 'Open' } });
  });

  it('refuses a last day before the first, and unsafe links', async () => {
    expect((await save('announcements', { ...announcement, endDate: dayFromNow(-1) })).status).toBe(400);
    expect((await save('announcements', { ...announcement, buttonLink: 'javascript:alert(1)' })).status).toBe(400);
  });
});
