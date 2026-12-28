/**
 * Loads made-up records into an EMPTY test database (npm run seed:sample).
 * Creates no login; use seed:admin for that. Never runs on the live database.
 */
import { connectToDatabase } from '../src/server/db/connect';
import { getRuntimeEnvironment } from '../src/server/environment';
import { insertSampleData, SAMPLE_MODELS } from '../tests/support/sample-data';

async function main() {
  if (getRuntimeEnvironment() === 'live') throw new Error('Refusing to add made-up data to the live database.');
  await connectToDatabase();

  for (const model of SAMPLE_MODELS) {
    if (await model.exists({})) throw new Error(`The database already has records (${model.modelName}). Nothing was added.`);
  }

  await insertSampleData();
  console.log('Made-up data added.');
}

main().then(() => process.exit(0), (error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
