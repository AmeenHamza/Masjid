import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { cookieJar, later, sendNotification } = vi.hoisted(() => ({ cookieJar: new Map<string, string>(), later: [] as Promise<unknown>[], sendNotification: vi.fn() }));
vi.mock('next/headers', () => ({ cookies: async () => ({ get: (name: string) => (cookieJar.has(name) ? { value: cookieJar.get(name) } : undefined) }), headers: async () => new Headers() }));
vi.mock('next/cache', () => ({ unstable_cache: (load: unknown) => load, unstable_noStore: () => undefined, revalidateTag: () => undefined, revalidatePath: () => undefined }));
vi.mock('@/server/run-later', () => ({ runLater: (_name: string, work: () => Promise<unknown>) => { later.push(work()); } }));
vi.mock('web-push', () => ({ sendNotification }));

import { startMemoryDatabase } from '../support/memory-database';
import { SAMPLE_NOTICE } from '../support/sample-data';
import { signIn } from '../support/admin-session';
import * as collectionApi from '@/app/api/admin/[collection]/route';
import * as recordApi from '@/app/api/admin/[collection]/[id]/route';
import { Announcement } from '@/features/announcements/models/Announcement';
import { getAnnouncements } from '@/features/announcements/server/public-announcements';
import { getHomeData } from '@/features/home/server/home-data';
import { PushSubscription } from '@/features/notifications/models/PushSubscription';
import { getTodayKey } from '@/lib/calculations';
import { connectToDatabase } from '@/server/db/connect';

let database: Awaited<ReturnType<typeof startMemoryDatabase>>;
const days = { startDate: getTodayKey(), endDate: getTodayKey(), active: true };
const notice = { style: 'Important', ...SAMPLE_NOTICE, ...days };
const popup = { style: 'Popup', titleEn: 'Title', titleUr: 'عنوان', textEn: 'Text', amount: 500, buttonEn: 'Open', buttonLink: '/donations', ...days };

const request = (method: string, body?: unknown) => new Request('http://localhost/api', { method, ...(body ? { body: JSON.stringify(body) } : {}) });
const read = async (response: Response) => ({ status: response.status, body: await response.json() });
const save = async (body: unknown) => read(await collectionApi.POST(request('POST', body), { params: Promise.resolve({ collection: 'announcements' }) }));
const change = async (id: unknown, body: unknown) => read(await recordApi.PATCH(request('PATCH', body), { params: Promise.resolve({ collection: 'announcements', id: String(id) }) }));

beforeAll(async () => {
  database = await startMemoryDatabase('masjid_test');
  Object.assign(process.env, { TEST_MONGO_URI: database.uri, JWT_SECRET: 'only-for-tests-'.repeat(4), VAPID_PUBLIC_KEY: 'public', VAPID_PRIVATE_KEY: 'private', VAPID_SUBJECT: 'mailto:nobody@example.test' });
  await connectToDatabase();
});
beforeEach(async () => {
  await Promise.allSettled(later.splice(0));
  await Promise.all(Object.values(mongoose.models).map((model) => model.collection.deleteMany({})));
  sendNotification.mockReset().mockResolvedValue({ statusCode: 201 });
  await signIn(cookieJar, ['announcements:view', 'announcements:add', 'announcements:edit']);
});
afterAll(async () => {
  await Promise.allSettled(later);
  await mongoose.disconnect();
  await database?.stop();
});

describe('an important notice', () => {
  it('is saved without English and shown whole on both pages', async () => {
    expect((await save(notice)).status).toBe(201);
    const [[english], [urdu]] = [await getAnnouncements('en'), await getAnnouncements('ur')];
    expect(english).toEqual(urdu);
    expect(urdu).toMatchObject({ style: 'Important', amount: '', notice: { title: SAMPLE_NOTICE.titleUr, big: SAMPLE_NOTICE.bigUr, signature: SAMPLE_NOTICE.signatureUr } });
    expect((await getHomeData('en')).announcement?.text).toContain('13 لاکھ روپے سے تجاوز');
  });

  it('can be a heading alone, and refuses what is missing or too long', async () => {
    expect((await save({ style: 'Important', titleUr: 'اعلان', ...days })).status).toBe(201);
    const refused = async (body: object) => Object.keys((await save({ ...notice, ...body })).body.details.fieldErrors);
    expect(await refused({ titleUr: '' })).toEqual(['titleUr']);
    expect(await refused({ bigEn: '13 lakh' })).toEqual(['titleEn']);
    expect(await refused({ bigUr: 'ا'.repeat(61) })).toEqual(['bigUr']);
    expect(await refused({ style: 'Poster' })).toEqual(['style']);
    expect(await refused({ style: 'Popup' })).toEqual(['titleEn']);
    expect(await Announcement.countDocuments()).toBe(1);
  });

  it('is checked as a whole when a part of it changes', async () => {
    const { item } = (await save(notice)).body;
    expect((await change(item._id, { active: false })).status).toBe(200);
    expect((await change(item._id, { textEn: 'English' })).body.details.fieldErrors).toHaveProperty('titleEn');
    expect((await change(item._id, { style: 'Banner' })).status).toBe(400);
    expect((await change(item._id, { textEn: 'English', titleEn: 'Notice', warningUr: '' })).status).toBe(200);
    expect(await Announcement.findById(item._id).lean()).toMatchObject({ titleEn: 'Notice', warningUr: '', bigUr: SAMPLE_NOTICE.bigUr });
    expect((await change(new mongoose.Types.ObjectId(), { active: false })).status).toBe(404);
  });

  it('needs the same rights as every announcement', async () => {
    const { item } = (await save(notice)).body;
    await signIn(cookieJar, ['announcements:view', 'gallery:add']);
    expect([(await save(notice)).status, (await change(item._id, { bigUr: '1' })).status]).toEqual([403, 403]);
    cookieJar.clear();
    expect([(await save(notice)).status, (await change(item._id, { bigUr: '1' })).status]).toEqual([401, 401]);
  });

  it('is told to phones in its short version', async () => {
    await PushSubscription.create({ endpoint: 'https://fcm.googleapis.com/fcm/send/a', keys: { p256dh: 'p', auth: 'a' }, topics: ['announcements'], locale: 'en' });
    await save(notice);
    await Promise.all(later);
    expect(JSON.parse(sendNotification.mock.calls[0][1])).toMatchObject({ title: SAMPLE_NOTICE.titleUr, body: expect.stringContaining('13 لاکھ روپے سے') });
  });
});

describe('announcements from before', () => {
  it('are shown as they were and keep their fields after an edit', async () => {
    const stored = { ...popup, startDate: new Date(days.startDate), endDate: new Date(days.endDate), createdAt: new Date(), updatedAt: new Date() };
    const { insertedId } = await Announcement.collection.insertOne({ ...stored });
    expect(await getAnnouncements('en')).toEqual([{ id: String(insertedId), style: 'Popup', title: 'Title', text: 'Text', amount: expect.stringContaining('500'), button: { label: 'Open', href: '/donations' }, from: days.startDate, until: days.endDate }]);
    expect((await change(insertedId, { textEn: 'New text' })).status).toBe(200);
    const after = await Announcement.collection.findOne({ _id: insertedId });
    expect(Object.keys(after!).sort()).toEqual([...Object.keys(stored), '_id', 'addedBy'].sort());
  });
});
