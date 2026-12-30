/**
 * Loads made-up records into an EMPTY test database (npm run seed:sample).
 * Creates no login; use seed:admin for that. Never runs on the live database.
 */
import { connectToDatabase } from '../src/server/db/connect';
import { getRuntimeEnvironment } from '../src/server/environment';
import { insertSampleData, SAMPLE_COLLECTIONS, SAMPLE_MODELS } from '../tests/support/sample-data';

async function main() {
  if (getRuntimeEnvironment() === 'live') throw new Error('Refusing to add made-up data to the live database.');
  await connectToDatabase();

  for (const model of [...SAMPLE_MODELS, ...SAMPLE_COLLECTIONS.map(({ model }) => model)]) {
    if (await model.collection.findOne({})) throw new Error(`The database already has records (${model.modelName}). Nothing was added.`);
  }

  await insertSampleData();
  for (const { model, records } of SAMPLE_COLLECTIONS) await model.create(records());
  console.log('Made-up data added.');
}

main().then(() => process.exit(0), (error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
