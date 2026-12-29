import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { startMemoryDatabase } from '../support/memory-database';

const PASSWORD = 'made-up-pass-1';
const ADMIN = { PREVIEW_ADMIN_EMAIL: 'first@example.test', PREVIEW_ADMIN_PASSWORD: PASSWORD };
let server: Awaited<ReturnType<typeof startMemoryDatabase>>;
let client: mongoose.Connection;

beforeAll(async () => {
  server = await startMemoryDatabase();
  client = await mongoose.createConnection(server.uri).asPromise();
});
afterEach(async () => {
  await client.useDb('masjid_test').dropDatabase();
});
afterAll(async () => {
  await client?.close();
  await server?.stop();
});

/** Runs the real build step with only the settings given here. */
function setUp(settings: Record<string, string>) {
  const env = { PATH: process.env.PATH, ...settings } as unknown as NodeJS.ProcessEnv;
  return new Promise<{ code: number | null; log: string }>((resolve) => {
    const child = spawn(process.execPath, ['--import', 'tsx', 'scripts/setup-preview.ts'], { env });
    let log = '';
    child.stdout.on('data', (data) => (log += data));
    child.stderr.on('data', (data) => (log += data));
    child.on('close', (code) => resolve({ code, log }));
  });
}

const preview = (settings: Record<string, string> = {}) => setUp({ VERCEL_ENV: 'preview', TEST_MONGO_URI: server.uri, ...settings });
const collection = (name: string) => client.useDb('masjid_test').collection(name);
const databaseNames = async () => (await client.db!.admin().listDatabases()).databases.map((entry) => entry.name);

describe('before every build', () => {
  it.each(['production', 'preview'])('forgets the records stored by an earlier build (%s)', async (environment) => {
    const stored = '.next/cache/fetch-cache/record-of-an-earlier-build';
    mkdirSync('.next/cache/fetch-cache', { recursive: true });
    writeFileSync(stored, '{}');
    await setUp({ VERCEL_ENV: environment, TEST_MONGO_URI: environment === 'preview' ? server.uri : '' });
    expect(existsSync(stored)).toBe(false);
  });
});

describe('preview database setup', () => {
  it('fills an empty database once, then changes nothing', async () => {
    const first = await preview(ADMIN);
    expect(first).toMatchObject({ code: 0 });
    expect(first.log).toContain('Made-up sample data added.');
    expect(first.log).toContain('First admin created');
    expect(first.log).not.toContain(PASSWORD);
    expect(first.log).not.toContain('127.0.0.1');

    const admin = await collection('adminusers').findOne({});
    expect(admin).toMatchObject({ email: 'first@example.test', role: 'admin' });
    expect(await bcrypt.compare(PASSWORD, admin!.passwordHash)).toBe(true);
    expect(await collection('shoprecords').countDocuments()).toBe(14);
    expect(await databaseNames()).not.toContain('test');

    const second = await preview({ PREVIEW_ADMIN_EMAIL: 'other@example.test', PREVIEW_ADMIN_PASSWORD: 'another-pass-22' });
    expect(second.code).toBe(0);
    expect(second.log).toContain('already has records');
    expect(second.log).toContain('An admin already exists');
    expect(await collection('adminusers').find().toArray()).toEqual([admin]);
    expect(await collection('shoprecords').countDocuments()).toBe(14);
  });

  it('makes keys for notifications once and never prints them', async () => {
    const [first, second] = await Promise.all([preview(ADMIN), preview(ADMIN)]);
    const [keys, ...others] = await collection('previewkeys').find().toArray();
    expect(others).toEqual([]);
    expect(keys.publicKey).toMatch(/^[\w-]{87}$/);
    const third = await preview();
    expect(third.log).toContain('test keys made by an earlier build');
    for (const { log } of [first, second, third]) expect(log).not.toContain(keys.privateKey);
    expect(await collection('previewkeys').find().toArray()).toEqual([keys]);

    await collection('previewkeys').deleteMany({});
    const own = await preview({ VAPID_PUBLIC_KEY: 'own-public', VAPID_PRIVATE_KEY: 'own-s3cret', VAPID_SUBJECT: 'mailto:a@example.test' });
    expect(own.log).toContain('keys from the settings');
    expect(own.log).not.toContain('s3cret');
    expect(await collection('previewkeys').countDocuments()).toBe(0);
  });

  it('renews the pictures of untouched sample records only', async () => {
    const old = { title: 'Sample: masjid by day', url: '/sample/masjid-day.jpg' };
    await collection('galleryitems').insertMany([{ ...old }, { title: 'My own title', url: old.url }, { title: old.title, url: 'https://pictures.test/real.jpg' }]);
    expect((await preview(ADMIN)).log).toContain('New sample pictures in 1 untouched sample records.');
    expect((await collection('galleryitems').find().toArray()).map((item) => item.url)).toEqual(['/sample/sample-prayer-hall.jpg', old.url, 'https://pictures.test/real.jpg']);
    expect((await preview()).log).toContain('No sample picture needed renewing.');
  });

  it('adds no sample data next to any existing record, and says how to get an admin', async () => {
    await collection('madrasarecords').insertOne({ title: 'mine' });
    const { code, log } = await preview();
    expect(code).toBe(0);
    expect(log).toContain('already has records');
    expect(log).toContain('Set PREVIEW_ADMIN_EMAIL and PREVIEW_ADMIN_PASSWORD');
    expect(await collection('shoprecords').countDocuments()).toBe(0);
    expect(await collection('madrasarecords').countDocuments()).toBe(1);
  });

  it('fills only the content collections that are empty, and leaves the others alone', async () => {
    await collection('shoprecords').insertOne({ shopName: 'mine', serialNumber: 'X' });
    await collection('projects').insertOne({ title: 'mine' });
    // Deleted by an admin: hidden on the site, but the collection is not empty.
    await collection('galleryitems').insertOne({ title: 'gone', deletedAt: new Date() });
    const { code, log } = await preview();
    expect(code).toBe(0);
    expect(log).toContain('added to empty collections: ramadandonations, ramadanexpenses, fitrahrecords, staffrecords, announcements.');
    expect(await collection('ramadandonations').countDocuments()).toBe(2);
    expect(await collection('ramadanexpenses').countDocuments()).toBe(2);
    expect(await collection('fitrahrecords').countDocuments()).toBe(3);
    for (const name of ['shoprecords', 'projects', 'galleryitems']) expect(await collection(name).countDocuments(), name).toBe(1);

    expect((await preview()).log).toContain('No other collection needed sample records.');
    expect(await collection('fitrahrecords').countDocuments()).toBe(3);
  });

  it('adds the data only once when two builds run together', async () => {
    const results = await Promise.all([preview(ADMIN), preview(ADMIN)]);
    expect(results.map(({ code, log }) => (code === 0 ? 0 : log))).toEqual([0, 0]);
    expect(await collection('shoprecords').countDocuments()).toBe(14);
    expect(await collection('donations').countDocuments()).toBe(1);
    expect(await collection('projects').countDocuments()).toBe(3);
    expect(await collection('galleryitems').countDocuments()).toBe(3);
    expect(await collection('adminusers').countDocuments()).toBe(1);
  });

  it.each<[string, Record<string, string>, string]>([
    ['a short password', { ...ADMIN, PREVIEW_ADMIN_PASSWORD: 's3cret-11ch' }, 'PREVIEW_ADMIN_PASSWORD must be at least 12 characters.'],
    ['a wrong email', { ...ADMIN, PREVIEW_ADMIN_EMAIL: 's3cret.example' }, 'PREVIEW_ADMIN_EMAIL is not a valid email address.'],
    ['no password', { PREVIEW_ADMIN_EMAIL: 's3cret@example.test' }, 'PREVIEW_ADMIN_EMAIL is set but PREVIEW_ADMIN_PASSWORD is not.'],
    ['no email', { PREVIEW_ADMIN_PASSWORD: 's3cret-long-enough' }, 'PREVIEW_ADMIN_PASSWORD is set but PREVIEW_ADMIN_EMAIL is not.'],
    ['neither', {}, 'Set PREVIEW_ADMIN_EMAIL and PREVIEW_ADMIN_PASSWORD']
  ])('warns once, creates no admin and carries on with %s', async (_, settings, reason) => {
    const { code, log } = await preview(settings);
    expect(code).toBe(0);
    const warnings = log.split('\n').filter((line) => line.includes('WARNING'));
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('[preview setup] WARNING: No admin was created.');
    expect(warnings[0]).toContain(reason);
    expect(log).not.toContain('s3cret');
    expect(log).toContain('Made-up sample data added.');
    expect(await collection('adminusers').countDocuments()).toBe(0);

    // Once the settings are right, the next build creates the admin; a later mistake leaves that admin alone.
    if (settings.PREVIEW_ADMIN_PASSWORD !== 's3cret-11ch') return;
    expect((await preview(ADMIN)).log).toContain('First admin created');
    const admins = await collection('adminusers').find().toArray();
    const later = await preview(settings);
    expect(later).toMatchObject({ code: 0 });
    expect(later.log).toContain('already exists was not changed');
    expect(await collection('adminusers').find().toArray()).toEqual(admins);
  });

  it('does nothing outside Preview', async () => {
    for (const VERCEL_ENV of ['production', 'development', '']) {
      expect(await setUp({ VERCEL_ENV, TEST_MONGO_URI: server.uri, MONGO_URI: server.uri, ...ADMIN })).toEqual({ code: 0, log: '' });
    }
    expect(await databaseNames()).not.toContain('masjid_test');
  });

  it('fails with a clear message and without secrets', async () => {
    const cases: Array<[Record<string, string>, string]> = [
      [{ TEST_MONGO_URI: '', MONGO_URI: server.uri }, 'TEST_MONGO_URI is not set'],
      [{ TEST_MONGO_URI: 'mongodb+srv://user:s3cret@host.invalid/test' }, 'Refusing to use the database "test"'],
      [{ TEST_MONGO_URI: 'mongodb+srv://user:s3cret@host.invalid/masjid_dev' }, 'must end in _test'],
      [{ TEST_MONGO_URI: 'mongodb+srv://user:pa/s3cret@host.invalid/masjid_test' }, 'URL-encoded'],
      [{ TEST_MONGO_URI: 'mongodb://user:s3cret@127.0.0.1:1/?serverSelectionTimeoutMS=300' }, 'Could not reach the test database'],
      // A wrong admin password must not hide a real problem.
      [{ ...ADMIN, PREVIEW_ADMIN_PASSWORD: 's3cret', TEST_MONGO_URI: 'mongodb://user:s3cret@127.0.0.1:1/?serverSelectionTimeoutMS=300' }, 'Could not reach the test database'],
      [{ ...ADMIN, PREVIEW_ADMIN_PASSWORD: 's3cret', TEST_MONGO_URI: 'mongodb+srv://user:s3cret@host.invalid/live' }, 'Refusing to use the database']
    ];
    const results = await Promise.all(cases.map(([settings]) => preview(settings)));
    results.forEach(({ code, log }, index) => {
      expect(code).toBe(1);
      expect(log).toContain('[preview setup] FAILED');
      expect(log).toContain(cases[index][1]);
      expect(log).not.toMatch(/s3cret|host\.invalid|127\.0\.0\.1/);
    });
    expect(await databaseNames()).not.toContain('masjid_test');
  });
});
