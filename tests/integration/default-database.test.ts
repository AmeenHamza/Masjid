import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import mongoose from 'mongoose';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { connectToDatabase } from '@/server/db/connect';
import { startMemoryDatabase } from '../support/memory-database';

let database: Awaited<ReturnType<typeof startMemoryDatabase>>;

beforeAll(async () => {
  database = await startMemoryDatabase();
  process.env.TEST_MONGO_URI = database.uri;
});

afterAll(async () => {
  await mongoose.disconnect();
  await database?.stop();
});

/** Runs a real script the way npm does, with only the settings given here. */
async function runScript(name: string, settings: Record<string, string>) {
  const env = { PATH: process.env.PATH, ...settings } as unknown as NodeJS.ProcessEnv;
  return await promisify(execFile)(process.execPath, ['--import', 'tsx', `scripts/${name}.ts`], { env });
}

it('the app and the seed scripts use masjid_test when TEST_MONGO_URI names no database', async () => {
  expect(new URL(database.uri).pathname).toBe('/');

  await runScript('seed-admin', { TEST_MONGO_URI: database.uri, ADMIN_EMAIL: 'admin@example.test', NEW_ADMIN_PASSWORD: 'made-up-password' });
  await runScript('seed-sample', { TEST_MONGO_URI: database.uri });

  const { connection } = await connectToDatabase();
  expect(connection.name).toBe('masjid_test');
  expect(await connection.collection('adminusers').countDocuments()).toBe(1);
  expect(await connection.collection('shoprecords').countDocuments()).toBe(10);

  const { databases } = await connection.db!.admin().listDatabases();
  expect(databases.map((entry) => entry.name)).not.toContain('test');
});

it('the seed scripts still refuse a database named test', async () => {
  const uri = 'mongodb+srv://user:s3cret@live.invalid/test';
  await expect(runScript('seed-sample', { TEST_MONGO_URI: uri })).rejects.toThrow('Refusing to use the database "test"');
  await expect(runScript('seed-admin', { TEST_MONGO_URI: uri, ADMIN_EMAIL: 'a@example.test' })).rejects.toThrow('Refusing to use the database "test"');
});
