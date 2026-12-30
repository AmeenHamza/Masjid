import mongoose from 'mongoose';
import { DatabaseSafetyError, getRuntimeEnvironment, resolveDatabase } from '../../src/server/environment';

type Env = Record<string, string | undefined>;
export type StoredRecord = Record<string, unknown> & { _id: unknown; month?: unknown; year?: unknown; shopName?: unknown; familyName?: unknown };

/** The database to compare in. Stricter than the site itself: also on this computer only a name that ends in _test will do. */
export function resolveCopy(env: Env = process.env) {
  if (getRuntimeEnvironment(env) === 'live') throw new DatabaseSafetyError('Refusing to compare on the live site. Restore a backup into a test database first.');
  const { uri, dbName } = resolveDatabase(env);
  if (!dbName || !/_test$/i.test(dbName)) throw new DatabaseSafetyError('Refusing to compare: the name of the database in TEST_MONGO_URI must end in _test.');
  return { uri, dbName };
}

/**
 * Opens the copy for reading. The driver is used directly, because the models
 * of the site would create collections and indexes as soon as they connect.
 */
export async function openCopy(env: Env = process.env) {
  const { uri, dbName } = resolveCopy(env);
  const client = await mongoose.mongo.MongoClient.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  const db = client.db(dbName);
  return {
    dbName,
    read: (collection: string) => db.collection(collection).find().toArray() as Promise<StoredRecord[]>,
    /** The fields that each have a rule against duplicates in this copy. */
    readUniqueFields: async (collection: string) => {
      const known = await db.listCollections({ name: collection }).hasNext();
      const indexes = known ? await db.collection(collection).indexes() : [];
      return indexes.filter((index) => index.unique).map((index) => Object.keys(index.key).join('+'));
    },
    close: () => client.close()
  };
}

export type Copy = Awaited<ReturnType<typeof openCopy>>;

const COLLECTIONS = {
  shops: 'shoprecords', donations: 'donations', otherIncome: 'incomerecords', expenses: 'expenserecords',
  fitrah: 'fitrahrecords', ramadanDonations: 'ramadandonations', ramadanExpenses: 'ramadanexpenses',
  timetables: 'prayertimes', slides: 'heroslides', staff: 'staffrecords', roles: 'customroles', admins: 'adminusers'
} as const;

export type Records = Record<keyof typeof COLLECTIONS, StoredRecord[]>;

export async function readRecords(copy: Copy): Promise<Records> {
  const lists = await Promise.all(Object.entries(COLLECTIONS).map(async ([key, name]) => [key, await copy.read(name)] as const));
  return Object.fromEntries(lists) as Records;
}
