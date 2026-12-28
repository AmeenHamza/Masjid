/**
 * One-off: change an existing admin's password.
 *
 * The login flow (src/app/api/auth/login/route.ts) checks the typed password
 * against `passwordHash` on the AdminUser row in MongoDB - it never reads an
 * env var - so this is the only way to actually change the admin password.
 *
 * Usage (points at whatever MONGO_URI is in .env.local - set that to the
 * production connection string temporarily to change the live password):
 *
 *   npm run set:admin-password -- --email admin@masjid.com --password "NewStrongPass"
 *
 * Or via env instead of flags:
 *
 *   ADMIN_EMAIL=admin@masjid.com NEW_ADMIN_PASSWORD="NewStrongPass" npm run set:admin-password
 *
 * It only updates an existing row. If the email isn't found it lists the
 * admin emails that do exist and exits without changing anything.
 */
import bcrypt from 'bcryptjs';
import { connectToDatabase } from '../src/server/db/connect';
import { AdminUser } from '../src/features/auth/models/AdminUser';

function getArg(name: string): string | undefined {
  const prefix = `--${name}=`;
  const idx = process.argv.findIndex((a) => a === `--${name}` || a.startsWith(prefix));
  if (idx === -1) return undefined;
  const inline = process.argv[idx].startsWith(prefix) ? process.argv[idx].slice(prefix.length) : undefined;
  return inline ?? process.argv[idx + 1];
}

async function main() {
  const email = (getArg('email') || process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = getArg('password') || process.env.NEW_ADMIN_PASSWORD || '';

  if (!email) {
    console.error('Missing --email (or ADMIN_EMAIL). Example:\n  npm run set:admin-password -- --email admin@masjid.com --password "NewStrongPass"');
    process.exit(1);
  }
  if (password.length < 6) {
    console.error('Password must be at least 6 characters (the login form enforces this too).');
    process.exit(1);
  }

  await connectToDatabase();

  const user = await AdminUser.findOne({ email });
  if (!user) {
    const existing = await AdminUser.find({}, { email: 1, _id: 0 }).lean();
    console.error(`No admin found with email "${email}".`);
    if (existing.length) {
      console.error('Existing admin email(s):');
      for (const u of existing) console.error(`  - ${u.email}`);
    } else {
      console.error('There are no admin accounts at all - run `npm run seed:admin` to create the first one.');
    }
    process.exit(1);
  }

  user.passwordHash = await bcrypt.hash(password, 12);
  await user.save();

  console.log(`Password updated for admin: ${user.email}`);
  console.log('Log in with the new password now - the old one no longer works.');
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
