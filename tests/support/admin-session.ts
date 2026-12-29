import mongoose from 'mongoose';
import { signInOldAdmin, tokenFor } from './account';
import { startMemoryDatabase } from './memory-database';

export type Answer = { status: number; body: Record<string, any> };
export const read = async (response: Response): Promise<Answer> => ({ status: response.status, body: await response.json() });
export const request = (method: string, body?: unknown, headers?: Record<string, string>) =>
  new Request('http://localhost/api', { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

/** An empty in-memory database with one super admin. Import it only after the mocks of a test. */
export async function openTestDatabase() {
  const database = await startMemoryDatabase('masjid_test');
  Object.assign(process.env, { TEST_MONGO_URI: database.uri, JWT_SECRET: 'only-for-tests-'.repeat(4) });
  const { connectToDatabase } = await import('@/server/db/connect');
  await connectToDatabase();
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  return {
    empty: () => Promise.all(Object.values(mongoose.models).map((model) => model.collection.deleteMany({}))),
    close: async () => {
      await mongoose.disconnect();
      await database.stop();
    }
  };
}

export async function signIn(cookies: Map<string, string>, permissions?: string[]) {
  const [{ AdminUser }, { authCookieName }] = await Promise.all([import('@/features/auth/models/AdminUser'), import('@/features/auth/server/session')]);
  if (!permissions) return void cookies.set(authCookieName(), await signInOldAdmin(AdminUser));
  const user = await AdminUser.create({ name: 'Limited', email: `limited${Math.random()}@example.test`, passwordHash: 'x', accessLevel: 'limited', permissions });
  cookies.set(authCookieName(), await tokenFor(user as unknown as Parameters<typeof tokenFor>[0]));
}
