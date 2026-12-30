import mongoose from 'mongoose';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { measureDatabaseDistance } from '@/server/db/distance';
import { startMemoryDatabase } from '../support/memory-database';

let database: Awaited<ReturnType<typeof startMemoryDatabase>>;
beforeAll(async () => {
  database = await startMemoryDatabase('masjid_test');
  await mongoose.connect(database.uri);
});
afterAll(async () => {
  await mongoose.disconnect();
  await database.stop();
});

it('says how far the database is without giving away its address', async () => {
  const distance = await measureDatabaseDistance(3);
  expect(distance.allMs).toHaveLength(3);
  expect(distance.medianMs).toBeLessThan(1000);
  expect(distance.databaseRegion).toBeNull();
  expect(JSON.stringify(distance)).not.toMatch(/127\.0\.0\.1|mongodb/);
});
