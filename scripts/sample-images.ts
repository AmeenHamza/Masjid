import { cpSync, rmSync } from 'node:fs';
import { getRuntimeEnvironment } from '../src/server/environment';

const PUBLIC_COPY = 'public/sample';

/** The example pictures can be opened on previews and developers' computers only, see sample-images/README.md. */
export function prepareSampleImages(env: Record<string, string | undefined> = process.env, target = PUBLIC_COPY) {
  if (getRuntimeEnvironment(env) !== 'safe') {
    rmSync(target, { recursive: true, force: true, maxRetries: 3 });
    return false;
  }
  cpSync('sample-images', target, { recursive: true, filter: (file) => !file.endsWith('.md') });
  return true;
}
