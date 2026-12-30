import { adminLoginSchema } from '../../src/features/admin/validators';
import { SAMPLE_ADMIN } from '../../tests/support/sample-data';
import { MIN_PASSWORD_LENGTH } from '../admin-prompt';
import { PreviewSetupError } from './failure';

/** bcrypt silently ignores everything after 72 bytes. */
const MAX_PASSWORD_BYTES = 72;

/** The first admin from the Preview settings, or null if neither is set. Messages never include the values. */
export function readFirstAdmin(env: Record<string, string | undefined>) {
  const email = env.PREVIEW_ADMIN_EMAIL?.trim().toLowerCase();
  const password = env.PREVIEW_ADMIN_PASSWORD;
  if (!email && !password) return null;
  if (!email) throw new PreviewSetupError('PREVIEW_ADMIN_PASSWORD is set but PREVIEW_ADMIN_EMAIL is not.');
  if (!password) throw new PreviewSetupError('PREVIEW_ADMIN_EMAIL is set but PREVIEW_ADMIN_PASSWORD is not.');

  if (!adminLoginSchema.shape.email.safeParse(email).success) {
    throw new PreviewSetupError('PREVIEW_ADMIN_EMAIL is not a valid email address.');
  }
  if (password !== password.trim()) {
    throw new PreviewSetupError('PREVIEW_ADMIN_PASSWORD starts or ends with a space or line break.');
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new PreviewSetupError(`PREVIEW_ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  if (Buffer.byteLength(password) > MAX_PASSWORD_BYTES) {
    throw new PreviewSetupError(`PREVIEW_ADMIN_PASSWORD must be at most ${MAX_PASSWORD_BYTES} characters (fewer if it has non-English letters).`);
  }
  if (password === SAMPLE_ADMIN.password) {
    throw new PreviewSetupError('PREVIEW_ADMIN_PASSWORD is the published example password. Choose another one.');
  }
  return { email, password };
}
