import { MongoMemoryReplSet } from 'mongodb-memory-server-core';

/** A throwaway MongoDB on this computer. A replica set, like Atlas, so transactions work. */
export async function startMemoryDatabase(name?: string) {
  const server = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  return { uri: server.getUri(name), stop: () => server.stop() };
}
