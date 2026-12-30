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
import * as ruleApi from '@/app/api/admin/attendance-rule/route';
import * as historyApi from '@/app/api/admin/history/route';
import { PrayerTimes } from '@/features/prayer-times/models/PrayerTimes';
import { StaffRecord } from '@/features/staff/models/StaffRecord';
import { getStaffAttendanceMonth, getStaffAttendanceOverview } from '@/features/staff/server/staff-attendance';
import { showDay } from '@/features/staff/staff-list';
import { getTodayKey } from '@/lib/calculations';

let database: Awaited<ReturnType<typeof openTestDatabase>>;
beforeAll(async () => {
  database = await openTestDatabase();
});
beforeEach(async () => {
  await database.empty();
  await signIn(cookieJar);
});
afterEach(() => void vi.useRealTimers());
afterAll(async () => await database?.close());

const params = { params: Promise.resolve({ collection: 'staff-records' }) };
const PRAYERS = ['fajr', 'zohar', 'asr', 'maghrib', 'isha'] as const;
const marks = (value: string | null) => Object.fromEntries(PRAYERS.map((prayer) => [`${prayer}Attendance`, value]));
const save = async (dateKey: string, values: object) => await read(await collectionApi.POST(request('POST', { staffName: 'Made-up Imam', role: 'Imam', dateKey, ...values }), params));
const setRule = async (unmarked: unknown) => await read(await ruleApi.PUT(request('PUT', { unmarked })));
const history = async (resource: string) => (await read(await historyApi.GET(new Request(`http://localhost/?resource=${resource}`)))).body.items;
const november = async () => Object.fromEntries((await getStaffAttendanceMonth('Imam', 11, 2026)).days.map((day) => [day.dateKey, Object.values(day.prayers).join(' ')]));
const all = (status: string) => Array(5).fill(status).join(' ');

describe('past prayers nobody marked', () => {
  it('are present by default, and "not marked" when a super admin chooses so', async () => {
    await save('2026-11-01', marks('Absent'));
    expect((await november())['2026-11-01']).toBe(all('Absent'));
    expect((await november())['2026-11-02']).toBe(all('Present'));

    expect((await setRule('NotMarked')).body.unmarked).toBe('NotMarked');
    const month = await getStaffAttendanceMonth('Imam', 11, 2026);
    expect(month.summary).toMatchObject({ daysCounted: 30, fajr: 0 });
    expect(await november()).toMatchObject({ '2026-11-01': all('Absent'), '2026-11-02': all('NotMarked'), '2026-11-30': all('NotMarked') });
    expect(Object.values((await getStaffAttendanceOverview())[0].prayers)).toEqual(Array(5).fill('NotMarked'));

    await setRule('Present');
    expect((await november())['2026-11-02']).toBe(all('Present'));
    expect(await StaffRecord.countDocuments()).toBe(1);
  });

  it('can be left unmarked one by one, and saving one prayer makes no other absent', async () => {
    await setRule('NotMarked');
    expect((await save('2026-11-03', { ...marks(null), asrAttendance: 'Absent' })).status).toBe(201);
    expect((await november())['2026-11-03']).toBe('NotMarked NotMarked Absent NotMarked NotMarked');
    // What a client leaves out is still stored as absent, as before.
    await save('2026-11-04', { fajrAttendance: 'Present' });
    expect((await november())['2026-11-04']).toBe('Present Absent Absent Absent Absent');
  });

  it('a super admin corrects a day long past, and the activity log keeps it', async () => {
    const { body } = await save('2026-11-05', marks('Present'));
    const response = await recordApi.PATCH(request('PATCH', { ishaAttendance: 'Absent', fajrAttendance: null }), { params: Promise.resolve({ collection: 'staff-records', id: String(body.item._id) }) });
    expect(response.status).toBe(200);
    expect((await november())['2026-11-05']).toBe('Present Present Present Present Absent');
    const [line] = await history('staff-records');
    expect(line).toMatchObject({ action: 'update', adminEmail: 'admin@example.test' });
    expect(line.changes).toEqual(expect.arrayContaining([{ field: 'ishaAttendance', before: 'Present', after: 'Absent' }, { field: 'fajrAttendance', before: 'Present', after: null }]));
  });

  it('only a super admin changes the rule, and the change is written down', async () => {
    expect((await setRule('Absent')).status).toBe(400);
    await setRule('NotMarked');
    expect(await history('site-options')).toMatchObject([{ changes: [{ field: 'unmarkedAttendance', before: null, after: 'NotMarked' }] }]);
    await signIn(cookieJar, ['staff-records:view', 'staff-records:edit', 'settings:edit']);
    expect((await setRule('Present')).status).toBe(403);
    expect((await read(await ruleApi.GET())).body.unmarked).toBe('NotMarked');
    cookieJar.clear();
    expect([(await setRule('Present')).status, (await ruleApi.GET()).status]).toEqual([401, 401]);
  });

  it('counts nobody as present for a role without a person', async () => {
    expect(getTodayKey()).toMatch(/^\d{4}-/);
    expect(Object.values((await getStaffAttendanceOverview())[0].prayers)).toEqual(Array(5).fill('Absent'));
  });
});

describe('prayers still to come', () => {
  const DAY = '2026-12-30';
  const setClock = (time: string, day = DAY) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(`${day}T${time}:00+05:00`);
  };
  const stored = async (id: unknown) => {
    const record = await StaffRecord.findById(String(id)).lean<Record<string, unknown>>();
    return PRAYERS.map((prayer) => record![`${prayer}Attendance`]);
  };
  beforeEach(async () => {
    await PrayerTimes.create({ dateKey: DAY, fajr: '05:15', zohar: '13:30', asr: '17:00', maghrib: '18:45', isha: '20:30', juma: '13:45' });
  });

  it('are not saved, whatever is sent, until their time begins', async () => {
    setClock('17:00');
    const { body } = await save(DAY, marks('Present'));
    // Asr begins at 17:00; Maghrib is worked out from the sun (17:52).
    expect(await stored(body.item._id)).toEqual(['Present', 'Present', 'Present', null, null]);
    setClock('20:29');
    await save(DAY, { ...marks('Present'), asrAttendance: 'Absent' });
    expect(await stored(body.item._id)).toEqual(['Present', 'Present', 'Absent', 'Present', null]);
    setClock('20:30');
    await save(DAY, { ...marks('Present'), ishaAttendance: 'Absent' });
    expect(await stored(body.item._id)).toEqual(['Present', 'Present', 'Present', 'Present', 'Absent']);
    expect(await StaffRecord.countDocuments()).toBe(1);
  });

  it('are left out of an edit and of a day that has not begun, and a past day is saved whole', async () => {
    setClock('14:00');
    const { body } = await save(DAY, marks('Present'));
    await recordApi.PATCH(request('PATCH', { ishaAttendance: 'Absent', zoharAttendance: 'Absent' }), { params: Promise.resolve({ collection: 'staff-records', id: String(body.item._id) }) });
    expect(await stored(body.item._id)).toEqual(['Present', 'Absent', null, null, null]);
    expect(await stored((await save('2026-12-31', marks('Present'))).body.item._id)).toEqual(Array(5).fill(null));
    expect(await stored((await save('2026-12-29', marks('Absent'))).body.item._id)).toEqual(Array(5).fill('Absent'));
  });

  it('are shown as later, then follow the rule of the site', async () => {
    setClock('17:10');
    const { body } = await save(DAY, marks('Present'));
    const { due } = (await read(await ruleApi.GET())).body;
    const show = (time: string, unmarked: 'Present' | 'NotMarked', day = DAY) => PRAYERS.map((prayer) => showDay(body.item, unmarked, due, Date.parse(`${day}T${time}:00+05:00`))[`${prayer}Attendance`]);
    expect(show('17:10', 'Present')).toEqual(['Present', 'Present', 'Present', 'Later', 'Later']);
    expect(show('20:30', 'NotMarked')).toEqual(['Present', 'Present', 'Present', 'NotMarked', 'NotMarked']);
    expect(show('00:10', 'Present', '2026-12-31')).toEqual(Array(5).fill('Present'));
  });
});
