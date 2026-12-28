import { describe, expect, it } from 'vitest';
import { assertBuildEnvironment, getRuntimeEnvironment, resolveDatabase, resolveJwtSecret } from '@/server/environment';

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
    expect(resolveDatabase({ NODE_ENV: 'production', VERCEL_ENV: 'production', MONGO_URI: LIVE })).toEqual({ uri: LIVE });
  });

  it('does not add a database name to MONGO_URI, and ignores TEST_MONGO_URI on the live site', () => {
    const uri = 'mongodb+srv://user:s3cret@live.example.mongodb.net';
    expect(resolveDatabase({ VERCEL_ENV: 'production', MONGO_URI: uri, TEST_MONGO_URI: TEST })).toEqual({ uri });
    expect(() => resolveDatabase({ VERCEL_ENV: 'production', TEST_MONGO_URI: TEST })).toThrow('MONGO_URI is not set');
  });

  it.each(['development', 'test'])('never uses MONGO_URI in %s', (NODE_ENV) => {
    expect(() => resolveDatabase({ NODE_ENV, MONGO_URI: LIVE })).toThrow('TEST_MONGO_URI is not set');
  });

  it('never uses MONGO_URI in a preview or when it cannot tell where it runs', () => {
    expect(() => resolveDatabase({ NODE_ENV: 'production', VERCEL_ENV: 'preview', MONGO_URI: LIVE })).toThrow('TEST_MONGO_URI is not set');
    expect(() => resolveDatabase({ NODE_ENV: 'production', MONGO_URI: LIVE })).toThrow('Cannot tell');
  });

  it('accepts a local database and a named test database', () => {
    for (const [uri, dbName] of [[TEST, 'masjid_test'], ['mongodb://127.0.0.1:27017/anything', 'anything'], ['mongodb://localhost:1,localhost:2/x?replicaSet=rs', 'x']]) {
      expect(resolveDatabase({ NODE_ENV: 'development', TEST_MONGO_URI: uri, MONGO_URI: LIVE })).toEqual({ uri, dbName });
    }
  });

  it.each([
    'mongodb+srv://user:s3cret@test.example.mongodb.net',
    'mongodb+srv://user:s3cret@test.example.mongodb.net/',
    'mongodb+srv://user:s3cret@test.example.mongodb.net/?retryWrites=true&appName=Cluster0',
    'mongodb+srv://user:s3cret@test.example.mongodb.net?retryWrites=true',
    'mongodb://user:s3cret@a.example.net:27017,b.example.net:27017/?replicaSet=rs',
    'mongodb://127.0.0.1:27017'
  ])('uses masjid_test when no database is named: %s', (uri) => {
    for (const env of [{ VERCEL_ENV: 'preview' }, { NODE_ENV: 'development' }, { NODE_ENV: 'test' }, {}]) {
      expect(resolveDatabase({ ...env, TEST_MONGO_URI: uri })).toEqual({ uri, dbName: 'masjid_test' });
    }
  });

  it.each([
    ['the live connection string', LIVE],
    ['the default database name', 'mongodb+srv://user:s3cret@live.example.mongodb.net/test'],
    ['the default database name with options', 'mongodb+srv://user:s3cret@live.example.mongodb.net/test?retryWrites=true'],
    ['another name', 'mongodb+srv://user:s3cret@live.example.mongodb.net/masjid'],
    ['a blank name', 'mongodb+srv://user:s3cret@live.example.mongodb.net/%20'],
    ['a name that only contains test', 'mongodb+srv://user:s3cret@live.example.mongodb.net/masjid_test_live'],
    ['a mix of local and remote hosts', 'mongodb://localhost,live.example.com/masjid'],
    ['a host that only looks local', 'mongodb://localhost.example.com/masjid'],
    ['a password containing a local host', 'mongodb://user:localhost@live.example.com/masjid'],
    ['an unescaped slash in the password', 'mongodb+srv://user:pa/s3cret@test.example.mongodb.net/masjid_test'],
    ['an unescaped slash and question mark in the password', 'mongodb+srv://user:pa/s3cret?x@test.example.mongodb.net/masjid_test'],
    ['something that is not a connection string', 'masjid_test']
  ])('refuses %s as TEST_MONGO_URI, without showing the password', (_what, uri) => {
    let message = '';
    try {
      resolveDatabase({ NODE_ENV: 'development', TEST_MONGO_URI: uri });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain('[database safety]');
    expect(message).not.toContain('s3cret');
  });

  it('refuses the same database as MONGO_URI even if its name looks safe', () => {
    expect(() => resolveDatabase({ NODE_ENV: 'development', TEST_MONGO_URI: TEST, MONGO_URI: `${TEST}?w=majority` })).toThrow('same database');
    const unnamed = TEST.replace('masjid_test', '');
    expect(() => resolveDatabase({ NODE_ENV: 'development', TEST_MONGO_URI: unnamed, MONGO_URI: TEST })).toThrow('same database');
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
