import { copyFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { getRuntimeEnvironment } from '../src/server/environment';

const PUBLIC_COPY = 'public/sample';

/** The example pictures can be opened on previews and developers' computers only, see sample-images/README.md. */
export function prepareSampleImages(env: Record<string, string | undefined> = process.env, target = PUBLIC_COPY) {
  if (getRuntimeEnvironment(env) !== 'safe') {
    rmSync(target, { recursive: true, force: true, maxRetries: 3 });
    return false;
  }
  // One file at a time: copying the whole folder fails when two setups run at once.
  mkdirSync(target, { recursive: true });
  for (const file of readdirSync('sample-images')) {
    if (!file.endsWith('.md')) copyFileSync(`sample-images/${file}`, `${target}/${file}`);
  }
  return true;
}
