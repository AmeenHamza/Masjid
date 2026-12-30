import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { signInOldAdmin, tokenFor } from '../support/account';
import { startMemoryDatabase } from '../support/memory-database';

const cookieJar = new Map<string, string>();
const sent = vi.hoisted(() => ({ options: [] as object[], fails: false }));
vi.mock('next/headers', () => ({ cookies: async () => ({ get: (name: string) => (cookieJar.has(name) ? { value: cookieJar.get(name) } : undefined) }) }));
/** Never the real one. */
vi.mock('cloudinary', () => ({ v2: { config: () => undefined, uploader: { upload_stream: (options: object, done: (error: unknown, result?: object) => void) => ({
  end: () => { sent.options.push(options); if (sent.fails) done({ message: 'Invalid api_secret' }); else done(null, { secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/a.jpg', public_id: 'a' }); }
}) } } }));

import { POST } from '@/app/api/upload/route';
import { AdminUser, type StoredAdminUser } from '@/features/auth/models/AdminUser';
import { authCookieName } from '@/features/auth/server/session';
import { MAX_UPLOAD_BYTES } from '@/features/uploads/limits';
import { connectToDatabase } from '@/server/db/connect';

let database: Awaited<ReturnType<typeof startMemoryDatabase>>;
beforeAll(async () => {
  database = await startMemoryDatabase('masjid_test');
  Object.assign(process.env, { TEST_MONGO_URI: database.uri, JWT_SECRET: 'only-for-tests-'.repeat(4), CLOUDINARY_CLOUD_NAME: 'demo', CLOUDINARY_API_KEY: 'made-up', CLOUDINARY_API_SECRET: 'made-up' });
  await connectToDatabase();
});
beforeEach(async () => {
  await AdminUser.deleteMany({});
  Object.assign(sent, { options: [], fails: false });
  cookieJar.set(authCookieName(), await signInOldAdmin(AdminUser));
});
afterAll(async () => {
  for (const name of ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']) delete process.env[name];
  await mongoose.disconnect();
  await database?.stop();
});

async function upload(size = 10, type = 'video/mp4', mediaType = 'video') {
  const body = new FormData();
  body.append('file', new File([new Uint8Array(size)], 'a', { type }));
  body.append('mediaType', mediaType);
  const response = await POST(new Request('http://localhost/api/upload', { method: 'POST', body }));
  return { status: response.status, body: await response.json() };
}

describe('uploading', () => {
  it('needs a login and a permission for a section with pictures', async () => {
    expect((await upload()).status).toBe(200);
    for (const [permissions, status] of [[['gallery:add'], 200], [['projects:edit'], 200], [['gallery:view'], 403], [['shop-records:edit'], 403]] as const) {
      const user = await AdminUser.create({ name: 'U', email: `${permissions[0].replace(':', '-')}@example.test`, passwordHash: 'x', accessLevel: 'limited', permissions: [...permissions] });
      cookieJar.set(authCookieName(), await tokenFor(user as unknown as StoredAdminUser));
      expect((await upload()).status, permissions[0]).toBe(status);
    }
    cookieJar.clear();
    expect((await upload()).status).toBe(401);
    expect(sent.options).toHaveLength(3);
  });
  it('refuses what is too large or of the wrong kind, before anything is sent on', async () => {
    expect((await upload(MAX_UPLOAD_BYTES + 1)).status).toBe(413);
    expect((await upload(10, 'text/html', 'image')).status).toBe(400);
    expect((await upload(10, 'image/png', 'video')).status).toBe(400);
    expect(sent.options).toHaveLength(0);
  });
  it('does not repeat what Cloudinary said', async () => {
    sent.fails = true;
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(await upload()).toEqual({ status: 500, body: { ok: false, message: 'Upload failed' } });
    log.mockRestore();
  });
});
