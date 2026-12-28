/**
 * Creates the first admin account in the TEST database (npm run seed:admin).
 * Never changes an account that already exists; use set:admin-password for that.
 */
import bcrypt from 'bcryptjs';
import { connectToDatabase } from '../src/server/db/connect';
import { AdminUser } from '../src/features/auth/models/AdminUser';
import { ask, askNewPassword } from './admin-prompt';

async function main() {
  const email = (process.env.ADMIN_EMAIL || await ask('Admin email: ')).toLowerCase();
  if (!email.includes('@')) throw new Error('A valid admin email is required.');

  await connectToDatabase();
  if (await AdminUser.exists({ email })) {
    throw new Error(`${email} already exists and was not changed. To change its password run "npm run set:admin-password".`);
  }

  await AdminUser.create({ name: 'Masjid Admin', email, passwordHash: await bcrypt.hash(await askNewPassword(), 12), role: 'admin' });
  console.log(`Created admin account: ${email}`);
}

main().then(() => process.exit(0), (error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
