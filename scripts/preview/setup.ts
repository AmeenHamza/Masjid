import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { AdminUser } from '../../src/features/auth/models/AdminUser';
import { generateVAPIDKeys } from 'web-push';
import { PreviewKeys } from '../../src/features/notifications/models/PreviewKeys';
import { connectToDatabase } from '../../src/server/db/connect';
import { measureDatabaseDistance } from '../../src/server/db/distance';
import { resolveDatabase } from '../../src/server/environment';
import { insertSampleData, REPLACED_SAMPLES, SAMPLE_COLLECTIONS, SAMPLE_MODELS } from '../../tests/support/sample-data';
import { PreviewSetupError } from './failure';
import { readFirstAdmin } from './first-admin';

/** Only adds records where there are none, and renews the pictures of untouched sample records. Returns what it did, for the build log. */
export async function setUpPreviewDatabase(): Promise<string[]> {
  if (process.env.VERCEL_ENV !== 'preview') throw new PreviewSetupError('This step only runs for Vercel Preview.');

  // The guard never returns MONGO_URI here. Of the names it allows, only _test may be filled automatically.
  if (!resolveDatabase().dbName?.toLowerCase().endsWith('_test')) {
    throw new PreviewSetupError('The database named in TEST_MONGO_URI must end in _test.');
  }
  const firstAdmin = checkFirstAdmin();

  // Lets the sample data join the transaction below without passing it around.
  mongoose.set('transactionAsyncLocalStorage', true);
  await connectToDatabase();
  try {
    return [await addSampleData(), await fillEmptyCollections(), await renewSamplePictures(), await addFirstAdmin(firstAdmin), await addPushKeys(), await describeDistance()];
  } finally {
    await mongoose.disconnect();
  }
}

async function describeDistance() {
  const { databaseRegion, medianMs } = await measureDatabaseDistance();
  return `The test database is in ${databaseRegion ?? 'an unknown region'}. One question from this build computer (${process.env.VERCEL_REGION ?? 'region unknown'}) takes ${medianMs} ms.`;
}

async function addSampleData() {
  // Collections and indexes cannot be created safely inside the transaction.
  for (const model of [...SAMPLE_MODELS, ...SAMPLE_COLLECTIONS.map(({ model }) => model), AdminUser]) await model.init();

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

/**
 * Also for a test database that is already in use. Asks the database itself
 * rather than the model, so a collection whose records an admin deleted is
 * not empty and stays as it is.
 */
async function fillEmptyCollections() {
  const filled: string[] = [];
  for (const { model, records } of SAMPLE_COLLECTIONS) {
    let added = false;
    await mongoose.connection.transaction(async (session) => {
      added = false;
      if (await model.collection.findOne({}, { session, projection: { _id: 1 } })) return;
      // The same ids every time: two builds running together then collide, and
      // the second is retried and finds the records of the first.
      const withIds = records().map((record, index) => ({ _id: index.toString(16).padStart(24, 'a'), ...record }));
      await model.create(withIds, { ordered: true });
      added = true;
    });
    if (added) filled.push(model.collection.name);
  }
  return filled.length ? `Made-up records added to empty collections: ${filled.join(', ')}.` : 'No other collection needed sample records.';
}

/** Only records that still have the title and the picture this script once gave them; an edited one stays as it is. */
async function renewSamplePictures() {
  let renewed = 0;
  for (const { model, old, fresh } of REPLACED_SAMPLES) renewed += (await model.collection.updateMany(old, { $set: fresh })).modifiedCount;
  return renewed ? `New sample pictures in ${renewed} untouched sample records.` : 'No sample picture needed renewing.';
}

/** A login that breaks the rules is never used, but does not stop the build either: the pages can be looked at without it. */
function checkFirstAdmin(): { admin: ReturnType<typeof readFirstAdmin>; problem?: string } {
  try {
    return { admin: readFirstAdmin(process.env) };
  } catch (error) {
    // These messages name the setting and the rule, never the value.
    if (error instanceof PreviewSetupError) return { admin: null, problem: error.message };
    throw error;
  }
}

async function addFirstAdmin({ admin, problem }: ReturnType<typeof checkFirstAdmin>) {
  const exists = await AdminUser.exists({});
  if (problem) return `WARNING: No admin was created. ${problem} ${exists ? 'The admin that already exists was not changed.' : 'There is no admin yet: correct it in Vercel, then redeploy.'}`;
  if (exists) return 'An admin already exists. No admin was added or changed.';
  if (!admin) {
    return 'WARNING: No admin was created. There is no admin yet. Set PREVIEW_ADMIN_EMAIL and PREVIEW_ADMIN_PASSWORD in Vercel for Preview only, then redeploy.';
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

/** Notifications need a pair of keys. Without them in the settings of the Preview, a pair is made once and stays the same, so phones that signed up keep working. */
async function addPushKeys() {
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;
  if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY && VAPID_SUBJECT) return 'Notifications use the keys from the settings.';
  if (await PreviewKeys.exists({ _id: 'vapid' })) return 'Notifications use the test keys made by an earlier build.';
  // Two builds at once: the first pair stays.
  await PreviewKeys.updateOne({ _id: 'vapid' }, { $setOnInsert: generateVAPIDKeys() }, { upsert: true });
  return 'Test keys for notifications were made and kept in the test database.';
}
