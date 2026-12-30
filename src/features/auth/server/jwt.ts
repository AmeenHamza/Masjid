import { SignJWT, jwtVerify } from 'jose';
import { resolveJwtSecret } from '@/server/environment';

// Read on use, not at import, so a missing secret fails with a clear message
// instead of ever falling back to a guessable one.
function getSecret() {
  return new TextEncoder().encode(resolveJwtSecret());
}

export type JwtUser = {
  id: string;
  email: string;
  /** Only super admins carry "admin": older versions of the site accept nothing else, and give it full access. */
  role: 'admin' | 'limited';
  /** The account's sessionVersion when it signed in. Missing in older tokens, which count as 0. */
  version?: number;
};

export async function signAuthToken(payload: JwtUser) {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(process.env.JWT_EXPIRES_IN || '7d')
    .sign(getSecret());
}

export async function verifyAuthToken(token: string) {
  const { payload } = await jwtVerify(token, getSecret());
  return payload as unknown as JwtUser & { exp: number; iat: number };
}
