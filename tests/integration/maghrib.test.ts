import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { openTestDatabase, read, request, signIn } from '../support/admin-session';

const cookieJar = vi.hoisted(() => new Map<string, string>());
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-forwarded-for': Math.random().toString() }),
  cookies: async () => ({ get: (name: string) => (cookieJar.has(name) ? { value: cookieJar.get(name) } : undefined) })
}));
vi.mock('next/cache', () => ({ unstable_cache: (load: unknown) => load, revalidateTag: () => undefined }));

import * as recordApi from '@/app/api/admin/[collection]/[id]/route';
import * as collectionApi from '@/app/api/admin/[collection]/route';
import * as historyApi from '@/app/api/admin/history/route';
import * as maghribApi from '@/app/api/admin/maghrib/route';
import { PrayerTimes } from '@/features/prayer-times/models/PrayerTimes';
import { getMaghrib } from '@/features/prayer-times/maghrib';
import { getSunToday } from '@/features/prayer-times/server/sun-times';
import { KARACHI_CENTRE } from '@/features/prayer-times/sun';
import { getTodayPrayerTimes } from '@/features/public-site/server/public-data';
import { getIftarToday } from '@/features/ramadan/server/iftar';

let database: Awaited<ReturnType<typeof openTestDatabase>>;
beforeAll(async () => {
  database = await openTestDatabase();
});
beforeEach(async () => {
  await database.empty();
  await signIn(cookieJar);
});
afterAll(async () => await database?.close());
const setDay = (day: string, clock = '10:00') => vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${day}T${clock}:00+05:00`) });
afterEach(() => vi.useRealTimers());

const params = { params: Promise.resolve({ collection: 'prayer-times' }) };
const times = { dateKey: '2026-12-01', fajr: '05:30', zohar: '13:15', asr: '16:30', isha: '20:00', juma: '13:30' };
const save = async (values: object = {}) => await read(await collectionApi.POST(request('POST', { ...times, ...values }), params));
const change = async (id: string, values: object) => await read(await recordApi.PATCH(request('PATCH', values), { params: Promise.resolve({ collection: 'prayer-times', id }) }));
const put = async (body: object) => await read(await maghribApi.PUT(request('PUT', body)));
const shown = async () => (await getTodayPrayerTimes()).maghrib;
const history = async (resource: string) => (await read(await historyApi.GET(new Request(`http://localhost/?resource=${resource}`)))).body.items;

describe('Maghrib', () => {
  it('changes by itself every day, and nothing else does', async () => {
    setDay('2026-12-29');
    await save({ maghrib: '18:30' });
    expect(await getTodayPrayerTimes()).toEqual({ fajr: '05:30', zohar: '13:15', asr: '16:30', maghrib: '17:52', isha: '20:00', juma: '13:30' });
    expect((await read(await maghribApi.GET())).body).toMatchObject({ time: '17:52', rule: { mode: 'automatic', isPlaceholder: true, minutes: 0 } });
    // One minute before and after midnight in Karachi.
    setDay('2027-01-09', '23:59');
    const before = await shown();
    setDay('2027-01-10', '00:01');
    expect([before, await shown()]).toEqual([getMaghrib('2027-01-09', { ...KARACHI_CENTRE, minutes: 0 }), getMaghrib('2027-01-10', { ...KARACHI_CENTRE, minutes: 0 })]);
    expect(await getTodayPrayerTimes()).toMatchObject({ fajr: '05:30', isha: '20:00' });
    expect(await PrayerTimes.countDocuments()).toBe(1);
  });

  it('follows the place and the minutes a super admin sets, and writes them down', async () => {
    setDay('2026-12-29');
    const place = { latitude: 24.83, longitude: 67.13 };
    expect((await put({ mode: 'automatic', minutes: 3, place })).body).toMatchObject({ rule: { ...place, minutes: 3, isPlaceholder: false }, time: getMaghrib('2026-12-29', { ...place, minutes: 3 }) });
    // Without a place, the saved one stays.
    expect((await put({ mode: 'automatic', minutes: -1 })).body.rule).toMatchObject({ ...place, minutes: -1, isPlaceholder: false });
    expect((await history('site-options'))[0].changes).toEqual([{ field: 'maghribMinutes', before: 3, after: -1 }]);
    // The device that is offline later gets the same rule.
    expect((await getSunToday()).rule).toEqual({ ...place, minutes: -1 });
  });

  it('can be set by hand, then stays until somebody changes it', async () => {
    setDay('2026-12-29');
    expect((await put({ mode: 'manual', time: '18:00' })).status).toBe(400);
    const { body } = await save();
    expect((await put({ mode: 'manual', time: '18:00' })).body).toMatchObject({ rule: { mode: 'manual' }, time: '18:00' });
    expect((await getSunToday()).rule).toBeUndefined();
    expect((await history('prayer-times'))[0].changes).toMatchObject([{ field: 'maghrib', after: '18:00' }]);
    setDay('2027-01-03');
    expect(await shown()).toBe('18:00');

    await change(body.item._id, { maghrib: '6:05 PM' });
    expect(await shown()).toBe('18:05');
    // A new timetable needs it too; an old page that does not send it is told so.
    expect((await save({ dateKey: '2027-01-03' })).status).toBe(400);
    expect((await save({ dateKey: '2027-01-03', maghrib: '18:06' })).status).toBe(201);
    expect(await shown()).toBe('18:06');

    await put({ mode: 'automatic', minutes: 0 });
    expect(await shown()).toBe(getMaghrib('2027-01-03', { ...KARACHI_CENTRE, minutes: 0 }));
  });

  it('refuses numbers and times that cannot be right', async () => {
    setDay('2026-12-29');
    await save();
    const bad = [{ mode: 'manual', time: '05:52' }, { mode: 'manual', time: 'soon' }, { mode: 'automatic', minutes: 31 }, { mode: 'automatic', minutes: 1.5 }, { mode: 'automatic', minutes: 0, place: { latitude: 67, longitude: 24.86 } }, { mode: 'automatic', minutes: 0, place: { latitude: 24.86 } }, {}];
    for (const body of bad) expect((await put(body)).status, JSON.stringify(body)).toBe(400);
    expect(await shown()).toBe('17:52');
  });

  it('is changed only by a super admin', async () => {
    await signIn(cookieJar, ['prayer-times:view', 'prayer-times:edit']);
    expect([(await put({ mode: 'automatic', minutes: 5 })).status, (await maghribApi.GET()).status]).toEqual([403, 200]);
    await signIn(cookieJar, ['projects:view']);
    expect((await maghribApi.GET()).status).toBe(403);
  });

  it('is the time of iftar in Ramadan', async () => {
    setDay('2027-02-20');
    await put({ mode: 'automatic', minutes: 2 });
    expect(await getIftarToday('en')).toMatch(/^6:\d\d PM$/);
    expect(await getIftarToday('en')).toContain((await shown()).slice(3));
    setDay('2026-12-29');
    expect(await getIftarToday('en')).toBe('');
  });
});
