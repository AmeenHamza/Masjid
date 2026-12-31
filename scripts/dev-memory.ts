/**
 * Runs the site on this computer with a temporary database and made-up data:
 * npm run dev:memory. Needs no settings and is wiped when it stops.
 * Pass "start" to run the production build instead of the dev server.
 * URDU_TEXTS=short or URDU_TEXTS=long writes Urdu into every typed field, for scripts/check-urdu-letters.mjs.
 */
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { prepareSampleImages } from './sample-images';
import { startMemoryDatabase } from '../tests/support/memory-database';
import { insertSampleAdmin, insertSampleData, SAMPLE_ADMIN, SAMPLE_COLLECTIONS } from '../tests/support/sample-data';
import { writeUrduTexts } from '../tests/support/urdu-texts';

async function main() {
  const command = process.argv[2] === 'start' ? 'start' : 'dev';
  const database = await startMemoryDatabase('masjid_dev');
  process.env.TEST_MONGO_URI = database.uri;
  // Blank values also stop Next.js from loading live settings from a .env file.
  process.env.MONGO_URI = '';
  process.env.APP_ENV = 'development';
  process.env.JWT_SECRET = randomBytes(48).toString('hex');

  prepareSampleImages();

  const { connectToDatabase } = await import('../src/server/db/connect');
  const connection = await connectToDatabase();
  await insertSampleData();
  for (const { model, records } of SAMPLE_COLLECTIONS) await model.create(records());
  if (process.env.URDU_TEXTS === 'short' || process.env.URDU_TEXTS === 'long') await writeUrduTexts(process.env.URDU_TEXTS);
  await insertSampleAdmin();
  await connection.disconnect();

  console.log(`\nMade-up data loaded. Admin login: ${SAMPLE_ADMIN.email} / ${SAMPLE_ADMIN.password}\n`);
  const next = spawn(process.execPath, ['node_modules/next/dist/bin/next', command, ...process.argv.slice(3)], { stdio: 'inherit' });
  const stop = () => next.kill('SIGTERM');
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  next.on('exit', async (code) => {
    await database.stop();
    process.exit(code ?? 0);
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
