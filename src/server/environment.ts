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

/** Used when TEST_MONGO_URI names no database; MongoDB itself would silently use one called "test". */
export const DEFAULT_TEST_DATABASE = 'masjid_test';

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
  // An unescaped "/" in the password would make the rest of it look like the
  // database name, which error messages show.
  const beforePath = uri.trim().split('/').slice(0, 3).join('/');
  if (!beforePath.includes('@') && uri.includes('@')) return null;
  return {
    hosts: match[1].toLowerCase().split(','),
    database: decodeURIComponent(match[2] ?? '')
  };
}

function isLocalHost(host: string) {
  return LOCAL_HOSTS.has(host.replace(/:\d+$/, ''));
}

/**
 * Returns the test database to use, or throws if the URI names one that is not
 * clearly for testing. Never echoes the URI, which holds a password.
 */
function getTestDatabaseName(uri: string, liveUri?: string): string {
  const target = parseTarget(uri);
  if (!target) throw new DatabaseSafetyError('TEST_MONGO_URI is not a valid MongoDB connection string. Special characters in the password must be URL-encoded.');
  const database = target.database || DEFAULT_TEST_DATABASE;

  const live = liveUri ? parseTarget(liveUri) : null;
  const sameHost = live?.hosts.some((host) => target.hosts.includes(host));
  if (live && sameHost && live.database.toLowerCase() === database.toLowerCase()) {
    throw new DatabaseSafetyError('TEST_MONGO_URI points at the same database as MONGO_URI. Use a separate test database.');
  }

  if (target.hosts.every(isLocalHost)) return database;

  if (!SAFE_DATABASE_NAME.test(database)) {
    throw new DatabaseSafetyError(`Refusing to use the database "${database}": outside the live site the name must end in _test, _dev or _staging.`);
  }
  return database;
}

/**
 * The database this process may use. Throws rather than fall back to the live one.
 *
 * `dbName` goes to the driver as an option and is not written into the URI,
 * because a name in the URI can also change where the login is checked.
 */
export function resolveDatabase(env: Env = process.env): { uri: string; dbName?: string } {
  const environment = getRuntimeEnvironment(env);

  if (environment === 'live') {
    if (!env.MONGO_URI) throw new DatabaseSafetyError('MONGO_URI is not set for the live site.');
    return { uri: env.MONGO_URI };
  }

  if (!env.TEST_MONGO_URI) {
    throw new DatabaseSafetyError(
      environment === 'unknown'
        ? 'Cannot tell whether this is the live site. Set APP_ENV=production on the live host only, or set TEST_MONGO_URI to a test database.'
        : 'TEST_MONGO_URI is not set. MONGO_URI is only used by the live site. Run "npm run dev:memory" to work without any database.'
    );
  }

  return { uri: env.TEST_MONGO_URI, dbName: getTestDatabaseName(env.TEST_MONGO_URI, env.MONGO_URI) };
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

const SHORTEST_RECOVERY_KEY = 32;
const LOOKS_LIKE_AN_EXAMPLE = /replace|example|change-?me|placeholder|your[-_ ]|password|dev-secret/i;
/** "xxxx…", "abcabc…" and other keys that are long but easy to guess. */
const REPEATS_ITSELF = /^(.+?)\1+$/;

/**
 * The key that opens the admin recovery page, or null when recovery is off.
 * It is off unless a good key is set: there is no default. docs/users-and-permissions.md
 */
export function resolveRecoveryKey(env: Env = process.env): string | null {
  const key = env.ADMIN_RECOVERY_KEY?.trim() ?? '';
  if (key.length < SHORTEST_RECOVERY_KEY || LOOKS_LIKE_AN_EXAMPLE.test(key) || REPEATS_ITSELF.test(key)) return null;
  // A secret that already has another use is known in more places.
  if ([env.JWT_SECRET, env.CRON_SECRET].some((other) => other?.trim() === key)) return null;
  return key;
}

/**
 * Fails a hosted build whose settings would leave the new version without a
 * database or a login. The host then keeps serving the previous version.
 */
export function assertBuildEnvironment(env: Env = process.env) {
  const environment = getRuntimeEnvironment(env);
  if (environment === 'unknown' && env.MONGO_URI) resolveDatabase(env);
  if (environment === 'live') {
    resolveDatabase(env);
    resolveJwtSecret(env);
  }
}
