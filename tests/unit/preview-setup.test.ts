import { describe, expect, it } from 'vitest';
import { describeFailure } from '../../scripts/preview/failure';
import { readFirstAdmin } from '../../scripts/preview/first-admin';
import { SAMPLE_ADMIN } from '../support/sample-data';

const EMAIL = 'first@example.test';
const PASSWORD = 'made-up-pass-1';

describe('first admin settings', () => {
  it('are optional together, and clean up the email', () => {
    expect(readFirstAdmin({})).toBeNull();
    expect(readFirstAdmin({ PREVIEW_ADMIN_EMAIL: ' First@Example.test ', PREVIEW_ADMIN_PASSWORD: PASSWORD })).toEqual({ email: EMAIL, password: PASSWORD });
    expect(readFirstAdmin({ PREVIEW_ADMIN_EMAIL: EMAIL, PREVIEW_ADMIN_PASSWORD: 'x'.repeat(72) })).not.toBeNull();
  });

  it.each([
    ['only an email', EMAIL, undefined],
    ['only a password', undefined, PASSWORD],
    ['an invalid email', 'secret-value', PASSWORD],
    ['11 characters', EMAIL, 'secret-valu'],
    ['73 characters', EMAIL, 'secret-value'.padEnd(73, 'x')],
    ['more than 72 bytes', EMAIL, 'پ'.repeat(40)],
    ['a line break at the end', EMAIL, 'secret-value-1\n'],
    ['the published example', EMAIL, SAMPLE_ADMIN.password]
  ])('are refused with %s, without showing the values', (_what, email, password) => {
    let message = '';
    try {
      readFirstAdmin({ PREVIEW_ADMIN_EMAIL: email, PREVIEW_ADMIN_PASSWORD: password });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain('PREVIEW_ADMIN_');
    expect(message).not.toContain('secret-valu');
    expect(message).not.toContain(EMAIL);
    if (password) expect(message).not.toContain(password.trim());
  });
});

describe('failure messages', () => {
  it.each([
    [{ name: 'MongooseServerSelectionError' }, 'Network Access'],
    [{ name: 'MongoServerError', code: 8000 }, 'refused the login'],
    [{ name: 'MongoServerError', code: 13 }, 'permission'],
    [{ name: 'Error', code: 'ENOTFOUND' }, 'does not exist'],
    [{ name: 'MongoParseError' }, 'not a valid'],
    [{ name: 'TypeError' }, 'Unexpected error (TypeError)'],
    [{ name: 'host.example.net s3cret' }, 'Unexpected error (unknown)']
  ])('explain %o and hide the details', (properties, expected) => {
    const error = Object.assign(new Error('mongodb+srv://user:s3cret@host.example.net failed'), properties);
    expect(describeFailure(error)).toContain(expected);
    expect(describeFailure(error)).not.toMatch(/s3cret|host\.example/);
  });

  it('cope with something that is not an error', () => {
    expect(describeFailure(undefined)).toContain('Unexpected error');
  });
});
