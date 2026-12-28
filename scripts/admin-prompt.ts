import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';

export const MIN_PASSWORD_LENGTH = 12;

/** Asks a question. With `hidden`, what is typed is not shown and never reaches the shell history. */
export async function ask(question: string, { hidden = false } = {}) {
  process.stdout.write(question);
  const output = hidden ? new Writable({ write: (_chunk, _encoding, done) => done() }) : process.stdout;
  const reader = createInterface({ input: process.stdin, output, terminal: hidden });
  const answer = await reader.question('');
  reader.close();
  if (hidden) process.stdout.write('\n');
  return answer.trim();
}

/** NEW_ADMIN_PASSWORD if set, otherwise typed twice. */
export async function askNewPassword() {
  const fromEnv = process.env.NEW_ADMIN_PASSWORD;
  const password = fromEnv ?? await ask(`New password (at least ${MIN_PASSWORD_LENGTH} characters): `, { hidden: true });
  if (password.length < MIN_PASSWORD_LENGTH) throw new Error(`The password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  if (!fromEnv && password !== await ask('Type it again: ', { hidden: true })) throw new Error('The two passwords do not match.');
  return password;
}
