import mongoose from 'mongoose';

export type DatabaseDistance = { databaseRegion: string | null; medianMs: number; allMs: number[] };

/** Where the connected database says it is, and how long one small question to it takes. Never contains its address. */
export async function measureDatabaseDistance(questions = 7): Promise<DatabaseDistance> {
  const db = mongoose.connection.db;
  if (!db) throw new Error('Connect to the database first.');
  // Atlas labels its servers, for example { provider: 'AWS', region: 'AP_SOUTH_1' }.
  const { tags } = (await db.command({ hello: 1 })) as { tags?: { provider?: string; region?: string } };
  const times: number[] = [];
  for (let count = 0; count < questions; count++) {
    const start = performance.now();
    await db.command({ ping: 1 });
    times.push(Math.round(performance.now() - start));
  }
  return {
    databaseRegion: tags?.region ? [tags.provider, tags.region].filter(Boolean).join(' ') : null,
    medianMs: [...times].sort((a, b) => a - b)[times.length >> 1],
    allMs: times
  };
}
