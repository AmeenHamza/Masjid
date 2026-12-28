import { DatabaseSafetyError } from '../../src/server/environment';

/** A problem whose message is written by us and safe to show in a build log. */
export class PreviewSetupError extends Error {}

/** Explains a failure without the database address, user name or password. */
export function describeFailure(error: unknown): string {
  if (error instanceof PreviewSetupError || error instanceof DatabaseSafetyError) return error.message;

  const { name = 'Error', code } = (error ?? {}) as { name?: string; code?: unknown };
  if (name === 'MongoParseError' || name === 'MongoAPIError' || name === 'MongoInvalidArgumentError' || name === 'URIError') {
    return 'TEST_MONGO_URI is not a valid MongoDB connection string. Special characters in the password must be URL-encoded.';
  }
  if (code === 'ENOTFOUND' || code === 'ENODATA' || code === 'ESERVFAIL') {
    return 'The server named in TEST_MONGO_URI does not exist. Copy the address from Atlas again.';
  }
  if (code === 18 || code === 8000) {
    return 'The test database refused the login. Check the user name and password in TEST_MONGO_URI.';
  }
  if (code === 13) {
    return 'The database user in TEST_MONGO_URI may not read and write masjid_test. Give it that permission in Atlas.';
  }
  if (/ServerSelection|NetworkError|NetworkTimeout/.test(name)) {
    return 'Could not reach the test database. In Atlas, check that the cluster is running and that Network Access allows 0.0.0.0/0.';
  }

  const kind = [name, code].filter((part) => /^[\w-]{1,60}$/.test(String(part ?? ''))).join(', code ');
  return `Unexpected error (${kind || 'unknown'}). Nothing was overwritten or deleted.`;
}
