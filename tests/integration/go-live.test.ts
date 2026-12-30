import { spawn } from 'node:child_process';
import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { compareHome, compareIncome, compareOthers, compareShops } from '../../scripts/compare/compare';
import { findProblems } from '../../scripts/compare/find-problems';
import { openCopy, readRecords, resolveCopy } from '../../scripts/compare/open-copy';
import { startMemoryDatabase } from '../support/memory-database';

let server: Awaited<ReturnType<typeof startMemoryDatabase>>;
let client: mongoose.Connection;
beforeAll(async () => {
  server = await startMemoryDatabase();
  client = await mongoose.createConnection(server.uri).asPromise();
});
afterAll(async () => {
  await client?.close();
  await server?.stop();
});

const at = (name: string) => server.uri.replace(/\/(\?|$)/, `/${name}$1`);
const fingerprint = async (name: string) => (await client.useDb(name).db!.command({ dbHash: 1 })).collections;
const connectionsEver = async () => (await client.db!.admin().serverStatus()).connections.totalCreated as number;

function run(script: string[], settings: Record<string, string>) {
  const env = { PATH: process.env.PATH, HOME: process.env.HOME, ...settings } as unknown as NodeJS.ProcessEnv;
  return new Promise<{ code: number | null; log: string }>((resolve) => {
    const child = spawn(process.execPath, script, { env });
    let log = '';
    child.stdout.on('data', (data) => (log += data));
    child.stderr.on('data', (data) => (log += data));
    child.on('close', (code) => resolve({ code, log }));
  });
}

describe('a Preview that was only given the live address', () => {
  const connect = ['--conditions=react-server', '--import', 'tsx', '-e', "import('./src/server/db/connect.ts').then((m) => (m.connectToDatabase ?? m.default.connectToDatabase)()).then(() => { console.log('CONNECTED'); process.exit(0); }, (error) => { console.log(error.message); process.exit(1); })"];

  it.each([
    ['the setup before the build', ['--import', 'tsx', 'scripts/setup-preview.ts']],
    ['every page and API route', connect]
  ])('never opens a connection to it: %s', async (_name, script) => {
    await client.useDb('masjid').collection('donations').replaceOne({ amount: 5 }, { amount: 5 }, { upsert: true });
    const before = [await fingerprint('masjid'), await connectionsEver()];
    const result = await run(script, { NODE_ENV: 'production', VERCEL: '1', VERCEL_ENV: 'preview', MONGO_URI: at('masjid'), PREVIEW_ADMIN_EMAIL: 'a@example.test', PREVIEW_ADMIN_PASSWORD: 'made-up-pass-1' });
    expect(result).toMatchObject({ code: 1, log: expect.stringContaining('TEST_MONGO_URI is not set') });
    expect([await fingerprint('masjid'), await connectionsEver()]).toEqual(before);
  });

  it('would have been noticed: Production does connect', async () => {
    const before = await connectionsEver();
    expect(await run(connect, { NODE_ENV: 'production', VERCEL_ENV: 'production', MONGO_URI: at('masjid') })).toEqual({ code: 0, log: 'CONNECTED\n' });
    expect(await connectionsEver()).toBeGreaterThan(before);
  });
});

describe('comparing old and new totals on a copy', () => {
  const now = { month: 12, year: 2026 };
  const on = (month: number, year = 2026) => ({ month, year, createdAt: new Date(Date.UTC(year, month - 1, 5)) });
  const shop = (name: string, month: number, paymentAmount: number, debtAmount: number, extra = {}) => ({ shopName: name, ownerName: 'T', paymentAmount, debtAmount, ...on(month), ...extra });
  const db = () => client.useDb('copy_test');

  beforeEach(async () => {
    await db().dropDatabase();
    await db().collection('shoprecords').insertMany([shop('A', 11, 100, 0), shop('B', 11, 50, 25), shop('C', 9, 0, 70), shop('D', 11, 10, 7, { deletedAt: new Date() })] as object[]);
    // 201 donations: the oldest one falls out of the 200 the old pages loaded.
    await db().collection('donations').insertMany([{ type: 'Friday', amount: 1000, ...on(1) }, ...Array.from({ length: 200 }, () => ({ type: 'Friday', amount: 1, ...on(12) }))]);
    await db().collection('incomerecords').insertOne({ amount: 30, ...on(12) });
    await db().collection('fitrahrecords').insertMany([{ familyName: 'X', membersCount: 4, amount: 5, ...on(3) }, { familyName: 'x', membersCount: 4, amount: 6, ...on(3) }]);
  });

  const compare = async () => {
    const copy = await openCopy({ TEST_MONGO_URI: at('copy_test') });
    try {
      const records = await readRecords(copy);
      const lines = [...compareHome(records, now), ...compareIncome(records), ...compareShops(records), ...compareOthers(records, now)];
      return { lines, problems: await findProblems(copy, records), find: (what: string) => lines.find((line) => line.what === what) };
    } finally {
      await copy.close();
    }
  };

  it('shows what the old site showed, the new figure and the reason', async () => {
    const { lines, find } = await compare();
    expect(lines.filter((line) => line.unexplained !== 0)).toEqual([]);
    expect(find('Home: total income')).toMatchObject({ old: 360, new: 380, why: expect.stringMatching(/Income Records.*\+30; .*deleted.*-10/) });
    expect(find('Home: owed by shops')).toMatchObject({ old: 102, new: 95 });
    expect(find('Income page: January 2026')).toMatchObject({ old: 0, new: 1000, why: expect.stringContaining('older than the newest 200') });
    expect(find('Shop page: owed, November 2026')).toMatchObject({ old: 25, new: 95 });
    expect(find('Donations page: friday, all months')).toMatchObject({ old: 200, new: 1200 });
    expect(find('Fitrah page: fitrah, families')).toMatchObject({ old: 2, new: 1 });
  });

  it('names records that can cause trouble', async () => {
    await db().collection('prayertimes').insertMany([{ dateKey: '2026-12-02', updatedAt: new Date(1) }, { dateKey: '2026-12-01', updatedAt: new Date(2) }, { dateKey: '2026-12-01', updatedAt: new Date(0) }]);
    await db().collection('adminusers').insertMany([{ email: 'a@example.test' }, { email: 'a@example.test' }]);
    await db().collection('heroslides').insertOne({ title: 'Old' });
    await db().collection('shoprecords').insertOne(shop('a ', 11, 0, 0));
    const text = (await compare()).problems.join('\n');
    for (const part of ['2026-12-01: 2 times', 'adminusers: 1 value(s)', 'Hero Slides: 1', 'Prayer times: 3 timetables', 'same shop, tenant and month', 'written in 2 ways']) expect(text).toContain(part);
    expect(text).not.toContain('a@example.test');
  });

  it('changes nothing, not even the indexes, and works as a command', async () => {
    const state = async () => [await fingerprint('copy_test'), await db().collection('shoprecords').indexes()];
    const before = await state();
    const result = await run(['--import', 'tsx', 'scripts/compare-totals.ts'], { TEST_MONGO_URI: at('copy_test') });
    expect(result).toMatchObject({ code: 0, log: expect.stringContaining('Every difference has a known reason') });
    expect(await state()).toEqual(before);
  });

  it.each(['masjid', 'masjid_dev', 'masjid_testing', 'test', 'masjid_test_live'])('refuses the database "%s", also on this computer', (name) => {
    expect(() => resolveCopy({ TEST_MONGO_URI: `mongodb://127.0.0.1/${name}` })).toThrow(/_test/);
  });

  it('refuses on the live site and never falls back to MONGO_URI', () => {
    expect(() => resolveCopy({ VERCEL_ENV: 'production', MONGO_URI: 'mongodb://127.0.0.1/a_test' })).toThrow('live site');
    expect(() => resolveCopy({ MONGO_URI: 'mongodb://127.0.0.1/a_test' })).toThrow('TEST_MONGO_URI');
    expect(resolveCopy({ TEST_MONGO_URI: 'mongodb://127.0.0.1/a_test' }).dbName).toBe('a_test');
  });
});
