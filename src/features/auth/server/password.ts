import bcrypt from 'bcryptjs';

/**
 * Versions of the site from before permissions existed treat every account as
 * a full admin. The hash of a limited or disabled account is stored with this
 * mark, which such a version cannot match, so going back to one never gives
 * that account more access.
 */
const RESTRICTED_MARK = 'restricted:';

type Status = { accessLevel?: string; disabled?: boolean };

export function markHash(hash: string, { accessLevel, disabled }: Status) {
  const plain = hash.startsWith(RESTRICTED_MARK) ? hash.slice(RESTRICTED_MARK.length) : hash;
  return accessLevel === 'limited' || disabled ? RESTRICTED_MARK + plain : plain;
}

export async function hashPassword(password: string, status: Status = {}) {
  return markHash(await bcrypt.hash(password, 12), status);
}

export async function passwordMatches(password: string, storedHash: string) {
  return await bcrypt.compare(password, markHash(storedHash, {}));
}
