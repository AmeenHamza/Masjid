/**
 * Changes the password of an existing admin.
 *
 *   npm run set:admin-password        test database (.env.local)
 *   npm run live:set-admin-password   LIVE database (.env.live.local, see docs/environments.md)
 */
import { connectToDatabase } from '../src/server/db/connect';
import { getRuntimeEnvironment } from '../src/server/environment';
import { AdminUser } from '../src/features/auth/models/AdminUser';
import { hashPassword } from '../src/features/auth/server/password';
import { ask, askNewPassword } from './admin-prompt';

async function main() {
  if (getRuntimeEnvironment() === 'live') {
    const answer = await ask('This changes a password on the LIVE site. Type LIVE to continue: ');
    if (answer !== 'LIVE') throw new Error('Stopped. Nothing was changed.');
  }

  const email = (process.env.ADMIN_EMAIL || await ask('Admin email: ')).toLowerCase();

  await connectToDatabase();
  const user = await AdminUser.findOne({ email });
  if (!user) {
    const existing = await AdminUser.find({}, { email: 1, _id: 0 }).lean();
    throw new Error(`No admin found with "${email}". Existing admins: ${existing.map((admin) => admin.email).join(', ') || 'none'}`);
  }

  user.passwordHash = await hashPassword(await askNewPassword(), { accessLevel: user.accessLevel ?? undefined, disabled: user.disabled ?? undefined });
  // Signs the user out everywhere.
  user.sessionVersion = (user.sessionVersion ?? 0) + 1;
  await user.save();
  console.log(`Password changed for ${user.email}. The old password no longer works.`);
}

main().then(() => process.exit(0), (error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
