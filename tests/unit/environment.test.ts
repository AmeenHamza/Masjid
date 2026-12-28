import { describe, expect, it } from 'vitest';
import { assertBuildEnvironment, getRuntimeEnvironment, resolveDatabaseUri, resolveJwtSecret } from '@/server/environment';

const LIVE = 'mongodb+srv://user:s3cret@live.example.mongodb.net/masjid';
const TEST = 'mongodb+srv://user:s3cret@test.example.mongodb.net/masjid_test';
const SECRET = 'x'.repeat(48);

describe('which environment is this', () => {
  it.each([
    [{ VERCEL_ENV: 'production' }, 'live'],
    [{ VERCEL_ENV: 'preview' }, 'safe'],
    [{ VERCEL_ENV: 'preview', APP_ENV: 'production' }, 'safe'],
    [{ APP_ENV: 'production' }, 'live'],
    [{ NODE_ENV: 'development', VERCEL_ENV: 'production', APP_ENV: 'production' }, 'safe'],
    [{ NODE_ENV: 'test', APP_ENV: 'production' }, 'safe'],
    [{ NODE_ENV: 'production' }, 'unknown'],
    [{}, 'unknown']
  ])('%o is %s', (env, expected) => {
    expect(getRuntimeEnvironment(env)).toBe(expected);
  });
});

describe('database guard', () => {
  it('uses MONGO_URI on the live site', () => {
    expect(resolveDatabaseUri({ NODE_ENV: 'production', VERCEL_ENV: 'production', MONGO_URI: LIVE })).toBe(LIVE);
  });

  it.each(['development', 'test'])('never uses MONGO_URI in %s', (NODE_ENV) => {
    expect(() => resolveDatabaseUri({ NODE_ENV, MONGO_URI: LIVE })).toThrow('TEST_MONGO_URI is not set');
  });

  it('never uses MONGO_URI in a preview or when it cannot tell where it runs', () => {
    expect(() => resolveDatabaseUri({ NODE_ENV: 'production', VERCEL_ENV: 'preview', MONGO_URI: LIVE })).toThrow('TEST_MONGO_URI is not set');
    expect(() => resolveDatabaseUri({ NODE_ENV: 'production', MONGO_URI: LIVE })).toThrow('Cannot tell');
  });

  it('accepts a local database and a named test database', () => {
    for (const uri of [TEST, 'mongodb://127.0.0.1:27017/anything', 'mongodb://localhost:1,localhost:2/x?replicaSet=rs']) {
      expect(resolveDatabaseUri({ NODE_ENV: 'development', TEST_MONGO_URI: uri, MONGO_URI: LIVE })).toBe(uri);
    }
  });

  it.each([
    ['the live connection string', LIVE],
    ['no database name', 'mongodb+srv://user:s3cret@live.example.mongodb.net'],
    ['no database name but options', 'mongodb+srv://user:s3cret@live.example.mongodb.net/?retryWrites=true'],
    ['the default database name', 'mongodb+srv://user:s3cret@live.example.mongodb.net/test'],
    ['a name that only contains test', 'mongodb+srv://user:s3cret@live.example.mongodb.net/masjid_test_live'],
    ['a mix of local and remote hosts', 'mongodb://localhost,live.example.com/masjid'],
    ['a host that only looks local', 'mongodb://localhost.example.com/masjid'],
    ['a password containing a local host', 'mongodb://user:localhost@live.example.com/masjid'],
    ['something that is not a connection string', 'masjid_test']
  ])('refuses %s as TEST_MONGO_URI, without showing the password', (_what, uri) => {
    let message = '';
    try {
      resolveDatabaseUri({ NODE_ENV: 'development', TEST_MONGO_URI: uri });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain('[database safety]');
    expect(message).not.toContain('s3cret');
  });

  it('refuses the same database as MONGO_URI even if its name looks safe', () => {
    expect(() => resolveDatabaseUri({ NODE_ENV: 'development', TEST_MONGO_URI: TEST, MONGO_URI: `${TEST}?w=majority` })).toThrow('same database');
  });
});

describe('login secret', () => {
  it.each([undefined, '', '   ', 'dev-secret', 'replace-with-long-random-secret', 'short'])('refuses %o', (JWT_SECRET) => {
    expect(() => resolveJwtSecret({ JWT_SECRET })).toThrow('JWT_SECRET');
  });

  it('accepts a long random secret', () => {
    expect(resolveJwtSecret({ JWT_SECRET: SECRET })).toBe(SECRET);
  });
});

describe('build check', () => {
  const live = { NODE_ENV: 'production', VERCEL_ENV: 'production', MONGO_URI: LIVE, JWT_SECRET: SECRET };

  it('passes for a complete live setup and for a build without any database', () => {
    expect(() => assertBuildEnvironment(live)).not.toThrow();
    expect(() => assertBuildEnvironment({ NODE_ENV: 'production' })).not.toThrow();
  });

  it('stops a live build that would have no database or no login', () => {
    expect(() => assertBuildEnvironment({ ...live, MONGO_URI: undefined })).toThrow('MONGO_URI');
    expect(() => assertBuildEnvironment({ ...live, JWT_SECRET: undefined })).toThrow('JWT_SECRET');
  });
});
