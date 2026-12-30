import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { openTestDatabase, read, request, signIn } from '../support/admin-session';
import ur from '../../messages/ur.json';

const cookieJar = vi.hoisted(() => new Map<string, string>());
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-forwarded-for': Math.random().toString() }),
  cookies: async () => ({ get: (name: string) => (cookieJar.has(name) ? { value: cookieJar.get(name) } : undefined) })
}));
vi.mock('next/cache', () => ({ unstable_cache: (load: unknown) => load, revalidateTag: () => undefined }));
vi.mock('next-intl/server', () => ({ getTranslations: async () => (key: 'masjidName' | 'address') => ur.common[key] }));

import * as recordApi from '@/app/api/admin/[collection]/[id]/route';
import { getSiteIdentity } from '@/features/public-site/server/site-identity';
import { MasjidSettings } from '@/features/settings/models/MasjidSettings';

const SAVED = { masjidName: 'JAMIA MASJID NOORANI AND MADRSA', address: 'Sector 48-A, Korangi', phone: '0300 0000000' };
let database: Awaited<ReturnType<typeof openTestDatabase>>;
beforeAll(async () => {
  database = await openTestDatabase();
});
beforeEach(async () => {
  await database.empty();
  await signIn(cookieJar);
  // Settings of the old version, without the new fields.
  await MasjidSettings.collection.insertOne({ ...SAVED });
});
afterAll(async () => await database?.close());

const save = async (changes: object) => {
  const { _id } = (await MasjidSettings.findOne().lean<{ _id: unknown }>())!;
  return await read(await recordApi.PATCH(request('PATCH', changes), { params: Promise.resolve({ collection: 'settings', id: String(_id) }) }));
};

describe('the name and address on the public pages', () => {
  it('are never English on Urdu pages, also with settings of the old version', async () => {
    expect(await getSiteIdentity('ur')).toMatchObject({ name: ur.common.masjidName, address: ur.common.address });
    expect(await getSiteIdentity('en')).toMatchObject({ name: SAVED.masjidName, address: SAVED.address });
  });

  it('are the Urdu ones of the settings, until those are emptied again', async () => {
    const urdu = { masjidNameUr: 'جامع مسجد', madrasaNameUr: 'مدرسہ', addressUr: 'کورنگی' };
    expect((await save(urdu)).status).toBe(200);
    expect(await MasjidSettings.findOne().lean()).toMatchObject({ ...SAVED, ...urdu });
    expect(await getSiteIdentity('ur')).toMatchObject({ name: 'جامع مسجد', address: 'کورنگی' });
    expect(await getSiteIdentity('en')).toMatchObject({ name: SAVED.masjidName, address: SAVED.address });

    expect((await save({ masjidNameUr: '', addressUr: ' ' })).status).toBe(200);
    expect(await getSiteIdentity('ur')).toMatchObject({ name: ur.common.masjidName, address: ur.common.address });
  });

  it('are kept as typed when the only name is already Urdu', async () => {
    await save({ masjidName: 'مسجد نور' });
    expect((await getSiteIdentity('ur')).name).toBe('مسجد نور');
  });
});
