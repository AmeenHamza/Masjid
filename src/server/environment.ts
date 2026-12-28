/**
 * Decides which database this process may talk to.
 *
 * - The live site uses MONGO_URI.
 * - Everything else (development, tests, previews, scripts) uses only
 *   TEST_MONGO_URI and refuses to start if that does not clearly point at a
 *   test database.
 *
 * It is an allow list on purpose: anything not recognised as safe is refused,
 * so a pasted live connection string fails instead of being used.
 *
 * Imported by next.config.ts, so keep it free of path aliases and imports.
 */
type Env = Record<string, string | undefined>;

export type RuntimeEnvironment = 'live' | 'safe' | 'unknown';

export class DatabaseSafetyError extends Error {
  constructor(message: string) {
    super(`[database safety] ${message}`);
    this.name = 'DatabaseSafetyError';
  }
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const SAFE_DATABASE_NAME = /^[a-z0-9][a-z0-9_-]*[_-](test|testing|dev|development|staging)$/i;

/**
 * NODE_ENV is checked first: `next dev` and the test runner can never count
 * as live, even if a copied .env file claims to be production.
 */
export function getRuntimeEnvironment(env: Env = process.env): RuntimeEnvironment {
  if (env.NODE_ENV === 'development' || env.NODE_ENV === 'test') return 'safe';
  if (env.VERCEL_ENV) return env.VERCEL_ENV === 'production' ? 'live' : 'safe';
  if (env.APP_ENV) return env.APP_ENV === 'production' ? 'live' : 'safe';
  return 'unknown';
}

function parseTarget(uri: string) {
  // Parsed by hand because a replica set URI lists several hosts, which URL rejects.
  const match = /^mongodb(?:\+srv)?:\/\/(?:[^/]*@)?([^/?]+)(?:\/([^?]*))?/i.exec(uri.trim());
  if (!match) return null;
  return {
    hosts: match[1].toLowerCase().split(','),
    database: decodeURIComponent(match[2] ?? '')
  };
}

function isLocalHost(host: string) {
  return LOCAL_HOSTS.has(host.replace(/:\d+$/, ''));
}

/** Throws unless the URI clearly names a test database. Never echoes the URI, which holds a password. */
export function assertTestDatabase(uri: string, liveUri?: string) {
  const target = parseTarget(uri);
  if (!target) throw new DatabaseSafetyError('TEST_MONGO_URI is not a valid MongoDB connection string.');

  const live = liveUri ? parseTarget(liveUri) : null;
  const sameHost = live?.hosts.some((host) => target.hosts.includes(host));
  if (live && sameHost && live.database.toLowerCase() === target.database.toLowerCase()) {
    throw new DatabaseSafetyError('TEST_MONGO_URI points at the same database as MONGO_URI. Use a separate test database.');
  }

  if (target.hosts.every(isLocalHost)) return;

  if (!target.database) {
    // MongoDB silently uses a database called "test" here, which may well be the live one.
    throw new DatabaseSafetyError('TEST_MONGO_URI has no database name. Add one that ends in _test, for example /masjid_test.');
  }
  if (!SAFE_DATABASE_NAME.test(target.database)) {
    throw new DatabaseSafetyError(`Refusing to use the database "${target.database}": outside the live site the name must end in _test, _dev or _staging.`);
  }
}

/** The connection string this process may use. Throws rather than fall back to the live one. */
export function resolveDatabaseUri(env: Env = process.env): string {
  const environment = getRuntimeEnvironment(env);

  if (environment === 'live') {
    if (!env.MONGO_URI) throw new DatabaseSafetyError('MONGO_URI is not set for the live site.');
    return env.MONGO_URI;
  }

  if (!env.TEST_MONGO_URI) {
    throw new DatabaseSafetyError(
      environment === 'unknown'
        ? 'Cannot tell whether this is the live site. Set APP_ENV=production on the live host only, or set TEST_MONGO_URI to a test database.'
        : 'TEST_MONGO_URI is not set. MONGO_URI is only used by the live site. Run "npm run dev:memory" to work without any database.'
    );
  }

  assertTestDatabase(env.TEST_MONGO_URI, env.MONGO_URI);
  return env.TEST_MONGO_URI;
}

export function isDatabaseConfigured(env: Env = process.env) {
  return Boolean(env.MONGO_URI || env.TEST_MONGO_URI);
}

const PLACEHOLDER_SECRETS = new Set(['dev-secret', 'replace-with-long-random-secret']);

export function resolveJwtSecret(env: Env = process.env): string {
  const secret = env.JWT_SECRET?.trim();
  const howTo = 'Generate one with: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"';
  if (!secret) throw new Error(`JWT_SECRET is not set, so admin login is disabled. ${howTo}`);
  if (PLACEHOLDER_SECRETS.has(secret) || secret.length < 32) {
    throw new Error(`JWT_SECRET is a known example or shorter than 32 characters, so logins could be forged. ${howTo}`);
  }
  return secret;
}

/**
 * Fails a hosted build whose settings would leave the new version without a
 * database or a login. The host then keeps serving the previous version.
 */
export function assertBuildEnvironment(env: Env = process.env) {
  const environment = getRuntimeEnvironment(env);
  if (environment === 'unknown' && env.MONGO_URI) resolveDatabaseUri(env);
  if (environment === 'live') {
    resolveDatabaseUri(env);
    resolveJwtSecret(env);
  }
}
