import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { openTestDatabase, read, request, signIn } from '../support/admin-session';

const { cookieJar, sendNotification, later, address } = vi.hoisted(() => ({ cookieJar: new Map<string, string>(), sendNotification: vi.fn(), later: [] as Promise<unknown>[], address: { value: '' } }));
vi.mock('web-push', () => ({ sendNotification }));
vi.mock('@/server/run-later', () => ({ runLater: (_name: string, work: () => Promise<unknown>) => later.push(work()) }));
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-forwarded-for': address.value || Math.random().toString() }),
  cookies: async () => ({ get: (name: string) => (cookieJar.has(name) ? { value: cookieJar.get(name) } : undefined) })
}));
vi.mock('next/cache', () => ({ unstable_cache: (load: unknown) => load, revalidateTag: () => undefined }));

import * as maghribApi from '@/app/api/admin/maghrib/route';
import * as statusApi from '@/app/api/admin/reminders/route';
import * as jobApi from '@/app/api/jobs/reminders/route';
import * as publicApi from '@/app/api/public/push/route';
import { JobRun } from '@/features/notifications/models/JobRun';
import { PreviewKeys } from '@/features/notifications/models/PreviewKeys';
import { PushSubscription } from '@/features/notifications/models/PushSubscription';
import { getPushSettings } from '@/features/notifications/server/push-settings';
import { sendDueReminders } from '@/features/notifications/server/send-reminders';
import { PrayerTimes } from '@/features/prayer-times/models/PrayerTimes';
import { saveSiteLayout } from '@/features/visibility/server/visibility';
import { MOVABLE_SECTIONS } from '@/features/visibility/public-parts';
import { isWithinLimit, VisitorLimit } from '@/server/db/visitor-limit';

const SECRET = 'made-up-secret-for-the-job';
let database: Awaited<ReturnType<typeof openTestDatabase>>;
beforeAll(async () => {
  database = await openTestDatabase();
});
beforeEach(async () => {
  await database.empty();
  await signIn(cookieJar);
  Object.assign(process.env, { VAPID_PUBLIC_KEY: 'public', VAPID_PRIVATE_KEY: 'private', VAPID_SUBJECT: 'mailto:nobody@example.test', CRON_SECRET: SECRET });
  sendNotification.mockReset().mockResolvedValue({ statusCode: 201 });
  address.value = '';
  later.length = 0;
  // A Tuesday; 2027-01-01 is a Friday.
  await PrayerTimes.create({ dateKey: '2026-12-01', fajr: '05:30', zohar: '13:15', asr: '16:30', isha: '20:00', juma: '13:30' });
});
afterEach(() => vi.useRealTimers());
afterAll(async () => await database?.close());

const ALL = ['fajr', 'zohar', 'asr', 'maghrib', 'isha', 'juma'];
const endpointOf = (name: string) => `https://fcm.googleapis.com/fcm/send/${name}`;
const KEYS = { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) };
const subscribe = async (name: string, values: object = {}) =>
  await read(await publicApi.POST(request('POST', { endpoint: endpointOf(name), keys: KEYS, topics: [], reminders: { prayers: ALL, minutes: 15 }, locale: 'en', ...values })));
const at = (clock: string, day = '2026-12-29') => Date.parse(`${day}T${clock}+05:00`);
const run = (clock: string, day?: string) => sendDueReminders(() => at(clock.length === 5 ? `${clock}:00` : clock, day));
const sent = () => sendNotification.mock.calls.map(([target, payload, options]) => ({ to: target.endpoint.split('/').pop(), title: JSON.parse(payload).title, language: JSON.parse(payload).language, ttl: options.TTL }));
const fail = (statusCode?: number) => async () => { throw Object.assign(new Error('push'), statusCode ? { statusCode } : {}); };

describe('reminders before a prayer', () => {
  it('come once, at the chosen time, however often the job runs', async () => {
    await subscribe('a');
    await run('16:14:59');
    expect(sent()).toEqual([]);
    for (const clock of ['16:15', '16:16', '16:20', '16:29:59']) await run(clock);
    expect(sent()).toEqual([{ to: 'a', title: 'Asr at 4:30 PM', language: 'en', ttl: 900 }]);
    await run('16:15', '2026-12-30');
    expect(sent()).toHaveLength(2);
  });

  it('cover a whole day, minute by minute, with Maghrib from the sun', async () => {
    await subscribe('a');
    for (const [day, titles] of [
      ['2026-12-29', ['Fajr at 5:30 AM', 'Zohar at 1:15 PM', 'Asr at 4:30 PM', 'Maghrib at 5:52 PM', 'Isha at 8:00 PM']],
      ['2027-01-01', ['Fajr at 5:30 AM', 'Juma at 1:30 PM', 'Asr at 4:30 PM', 'Maghrib at 5:54 PM', 'Isha at 8:00 PM']]
    ] as const) {
      sendNotification.mockClear();
      for (let minute = 0; minute < 1440; minute += 5) await sendDueReminders(() => at('00:00:20', day) + minute * 60_000);
      expect(sent().map((item) => item.title), day).toEqual(titles);
    }
  });

  it('never come once the prayer has started, even when the job was late', async () => {
    await subscribe('a');
    await run('16:30');
    await run('16:31');
    expect(sent()).toEqual([]);
    // The clock passes the start while the list is being worked through.
    const clock = vi.fn().mockReturnValueOnce(at('16:29:58')).mockReturnValue(at('16:30:00'));
    await sendDueReminders(clock);
    expect(sent()).toEqual([]);
    await run('16:29');
    expect(sent()).toMatchObject([{ ttl: 60 }]);
  });

  it('are not doubled when two jobs run at the same moment', async () => {
    await Promise.all(Array.from({ length: 60 }, (_, index) => subscribe(`p${index}`)));
    await Promise.all([run('16:15'), run('16:15'), run('16:15')]);
    expect(sent()).toHaveLength(60);
    expect(new Set(sent().map((item) => item.to)).size).toBe(60);
  });

  it('respect the prayers, the minutes and the language of each person', async () => {
    await subscribe('early', { reminders: { prayers: ['asr'], minutes: 60 }, locale: 'ur' });
    await subscribe('late', { reminders: { prayers: ['asr'], minutes: 5 } });
    await subscribe('other', { reminders: { prayers: ['isha'], minutes: 60 } });
    await subscribe('news', { reminders: undefined, topics: ['projects'] });
    await run('15:30');
    expect(sent()).toMatchObject([{ to: 'early', title: 'عصر کا وقت: 4:30 PM', language: 'ur' }]);
    await run('16:26');
    expect(sent().map((item) => item.to)).toEqual(['early', 'late']);
  });

  it('stop while the prayer times are hidden, and after somebody turns them off', async () => {
    await subscribe('a');
    const admin = { id: '507f1f77bcf86cd799439011', email: 'admin@example.test' };
    await saveSiteLayout({ hidden: ['home-prayer-times'], homeOrder: [...MOVABLE_SECTIONS] }, admin as never);
    await run('16:20');
    expect(sent()).toEqual([]);
    await saveSiteLayout({ hidden: [], homeOrder: [...MOVABLE_SECTIONS] }, admin as never);
    await publicApi.DELETE(request('DELETE', { endpoint: endpointOf('a') }));
    await run('16:20');
    expect(sent()).toEqual([]);
  });

  it('remove dead browsers, try a clear refusal again, and never repeat an unclear one', async () => {
    await subscribe('gone');
    sendNotification.mockImplementation(fail(410));
    expect(await run('16:15')).toMatchObject({ removed: 1 });
    expect(await PushSubscription.countDocuments()).toBe(0);

    await subscribe('busy');
    sendNotification.mockReset().mockImplementationOnce(fail(503)).mockResolvedValue({ statusCode: 201 });
    expect([await run('16:16'), await run('16:17'), await run('16:18')]).toMatchObject([{ failed: 1 }, { delivered: 1 }, { delivered: 0 }]);

    await database.empty();
    await PrayerTimes.create({ dateKey: '2026-12-01', fajr: '05:30', zohar: '13:15', asr: '16:30', isha: '20:00' });
    await subscribe('unclear');
    sendNotification.mockReset().mockImplementation(fail());
    await run('16:16');
    await run('16:17');
    expect(sendNotification).toHaveBeenCalledTimes(1);
    expect(await PushSubscription.countDocuments()).toBe(1);
  });
});

describe('the job', () => {
  const call = async (authorization?: string) => await read(await jobApi.GET(request('GET', undefined, authorization ? { authorization } : {})));

  it('answers only to the secret', async () => {
    for (const wrong of [undefined, SECRET, 'Bearer', 'Bearer ', 'Bearer undefined', `Bearer ${SECRET}x`, `bearer ${SECRET}`]) expect((await call(wrong)).status, wrong).toBe(401);
    expect(await JobRun.countDocuments()).toBe(0);
    expect(await call(`Bearer ${SECRET}`)).toMatchObject({ status: 200, body: { ok: true, delivered: 0 } });
    expect((await read(await jobApi.POST(request('POST', {}, { authorization: `Bearer ${SECRET}` })))).status).toBe(200);
  });

  it('is off without a secret, with a short one, and without keys', async () => {
    for (const secret of ['', 'short']) {
      process.env.CRON_SECRET = secret;
      expect((await call(`Bearer ${secret}`)).status).toBe(503);
    }
    process.env.CRON_SECRET = SECRET;
    delete process.env.VAPID_PUBLIC_KEY;
    expect((await call(`Bearer ${SECRET}`)).status).toBe(503);
  });

  it('shows an admin when it last ran and for how many people', async () => {
    await subscribe('a');
    await subscribe('b', { reminders: { prayers: [], minutes: 15 }, topics: ['projects'] });
    expect((await read(await statusApi.GET())).body).toMatchObject({ people: 1, lastRunAt: null });
    expect((await read(await statusApi.POST())).status).toBe(200);
    expect((await read(await statusApi.GET())).body.lastRunAt).toBeTruthy();
    await signIn(cookieJar, ['notifications:view']);
    expect([(await statusApi.GET()).status, (await statusApi.POST()).status]).toEqual([200, 403]);
  });
});

describe('the public address', () => {
  it('refuses what a page would never send', async () => {
    const bad = [{ reminders: { prayers: ['tahajjud'], minutes: 15 } }, { reminders: { prayers: ALL, minutes: 7 } }, { reminders: { prayers: ALL, minutes: '15' } }, { reminders: { prayers: [], minutes: 15 } }, { reminders: { prayers: [...ALL, 'asr'], minutes: 15 } }, { locale: 'fr' }, { endpoint: 'https://evil.test/x' }];
    for (const values of bad) expect((await subscribe('a', values)).status, JSON.stringify(values)).toBe(400);
    expect(await PushSubscription.countDocuments()).toBe(0);
  });

  it('keeps the reminders when a browser renews its address or an old page saves', async () => {
    await subscribe('a', { reminders: { prayers: ['fajr'], minutes: 30 } });
    await publicApi.POST(request('POST', { endpoint: endpointOf('b'), keys: KEYS, replaces: endpointOf('a') }));
    await subscribe('b', { reminders: undefined, topics: ['projects'] });
    expect(await PushSubscription.find().lean()).toMatchObject([{ endpoint: endpointOf('b'), reminders: { prayers: ['fajr'], minutes: 30 }, topics: ['projects'] }]);
  });

  it('counts requests of one visitor across all servers, without storing the address', async () => {
    const results = [];
    for (let count = 0; count < 4; count += 1) results.push(await isWithinLimit('test', '203.0.113.9', 3, 60, 1_000_000));
    expect(results).toEqual([true, true, true, false]);
    expect(await isWithinLimit('test', '203.0.113.10', 3, 60, 1_000_000)).toBe(true);
    expect(await isWithinLimit('test', '203.0.113.9', 3, 60, 1_060_000)).toBe(true);
    expect(JSON.stringify(await VisitorLimit.find().lean())).not.toContain('203.0.113');
    address.value = '203.0.113.50';
    const statuses = [];
    for (let count = 0; count < 61; count += 1) statuses.push((await subscribe('a')).status);
    expect([statuses[0], statuses[59], statuses[60]]).toEqual([200, 200, 429]);
  });
});

describe('a notice when a time is changed by hand', () => {
  const put = async (body: object) => {
    // Signs in again: the clock of this test jumps by weeks.
    await signIn(cookieJar);
    expect((await maghribApi.PUT(request('PUT', body))).status).toBe(200);
    await Promise.all(later);
  };

  it('is sent for Maghrib by hand, but not for its daily step', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: at('10:00:00') });
    await subscribe('a', { topics: ['prayer-times'] });
    await put({ mode: 'automatic', minutes: 0 });
    vi.setSystemTime(at('10:00:00', '2027-01-15'));
    await put({ mode: 'automatic', minutes: 0 });
    expect(sendNotification).not.toHaveBeenCalled();
    await put({ mode: 'manual', time: '18:15' });
    expect(sendNotification.mock.calls.map(([, payload]) => JSON.parse(payload).body)).toEqual(['Maghrib 6:15 PM']);
  });
});

describe('test keys of a Preview', () => {
  const PREVIEW = { VERCEL_ENV: 'preview' };
  it('are never used on the live site or anywhere else', async () => {
    await PreviewKeys.create({ publicKey: 'made', privateKey: 'made' });
    for (const env of [{ VERCEL_ENV: 'production' }, { VERCEL_ENV: 'development' }, {}, { VERCEL_ENV: 'production', VAPID_PUBLIC_KEY: 'x' }]) expect(await getPushSettings(env)).toBeNull();
    const own = { VAPID_PUBLIC_KEY: 'own', VAPID_PRIVATE_KEY: 'own', VAPID_SUBJECT: 'mailto:a@example.test' };
    expect(await getPushSettings({ ...PREVIEW, ...own })).toMatchObject({ publicKey: 'own' });
    expect(await getPushSettings(PREVIEW)).toMatchObject({ publicKey: 'made', privateKey: 'made' });
  });
});
