import mongoose from 'mongoose';
import { resolveDatabase } from '@/server/environment';

declare global {
  var mongooseConnection: {
    conn: typeof mongoose | null;
    promise: Promise<typeof mongoose> | null;
  } | undefined;
}

const cached = (global.mongooseConnection ??= { conn: null, promise: null });

export async function connectToDatabase() {
  // Checked on every call, before any network traffic.
  const { uri, dbName } = resolveDatabase();

  if (cached.conn) return cached.conn;

  // The default wait of 30 seconds is longer than a visitor, or the host, allows a page to take.
  const timeout = uri.includes('serverSelectionTimeoutMS') ? {} : { serverSelectionTimeoutMS: 5000 };
  cached.promise ??= mongoose.connect(uri, { bufferCommands: false, dbName, ...timeout });

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    // Forget the failed attempt, so one network blip does not break every
    // later request until the server restarts.
    cached.promise = null;
    throw error;
  }

  return cached.conn;
}

/** Runs `work` in a transaction, or without one on a standalone MongoDB, which does not support them. */
export async function withTransaction<T>(work: (session: mongoose.ClientSession | undefined) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => work(session));
  } catch (error) {
    const unsupported = (error as { code?: number }).code === 20;
    if (!unsupported) throw error;
    return await work(undefined);
  } finally {
    await session.endSession();
  }
}
