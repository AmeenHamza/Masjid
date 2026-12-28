import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { AdminUser } from '../../src/features/auth/models/AdminUser';
import { connectToDatabase } from '../../src/server/db/connect';
import { resolveDatabase } from '../../src/server/environment';
import { insertSampleData, SAMPLE_MODELS } from '../../tests/support/sample-data';
import { PreviewSetupError } from './failure';
import { readFirstAdmin } from './first-admin';

/** Only ever adds to an empty test database. Returns what it did, for the build log. */
export async function setUpPreviewDatabase(): Promise<string[]> {
  if (process.env.VERCEL_ENV !== 'preview') throw new PreviewSetupError('This step only runs for Vercel Preview.');

  // The guard never returns MONGO_URI here. Of the names it allows, only _test may be filled automatically.
  if (!resolveDatabase().dbName?.toLowerCase().endsWith('_test')) {
    throw new PreviewSetupError('The database named in TEST_MONGO_URI must end in _test.');
  }
  const firstAdmin = readFirstAdmin(process.env);

  // Lets the sample data join the transaction below without passing it around.
  mongoose.set('transactionAsyncLocalStorage', true);
  await connectToDatabase();
  try {
    return [await addSampleData(), await addFirstAdmin(firstAdmin)];
  } finally {
    await mongoose.disconnect();
  }
}

async function addSampleData() {
  // Collections and indexes cannot be created safely inside the transaction.
  for (const model of [...SAMPLE_MODELS, AdminUser]) await model.init();

  const { connection } = mongoose;
  const names = (await connection.db!.listCollections({}, { nameOnly: true }).toArray())
    .map((collection) => collection.name)
    .filter((name) => name !== AdminUser.collection.name && !name.startsWith('system.'));

  // All or nothing, so a failed build cannot leave half the data behind. If two
  // builds run at once, the second is retried and then finds the records.
  let added = false;
  await connection.transaction(async (session) => {
    added = false;
    for (const name of names) {
      if (await connection.collection(name).findOne({}, { session, projection: { _id: 1 } })) return;
    }
    await insertSampleData();
    added = true;
  });

  return added ? 'Made-up sample data added.' : 'The test database already has records. No sample data was added.';
}

async function addFirstAdmin(admin: ReturnType<typeof readFirstAdmin>) {
  if (await AdminUser.exists({})) return 'An admin already exists. No admin was added or changed.';
  if (!admin) {
    return 'There is no admin yet. Set PREVIEW_ADMIN_EMAIL and PREVIEW_ADMIN_PASSWORD in Vercel for Preview only, then redeploy.';
  }

  try {
    await AdminUser.create({ name: 'Masjid Admin', email: admin.email, passwordHash: await bcrypt.hash(admin.password, 12), role: 'admin' });
  } catch (error) {
    // Another build created the same admin a moment ago.
    if ((error as { code?: number }).code === 11000) return 'An admin already exists. No admin was added or changed.';
    throw error;
  }
  return 'First admin created from PREVIEW_ADMIN_EMAIL.';
}
