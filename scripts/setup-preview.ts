/**
 * Prepares the test database during a Vercel Preview build (part of "npm run build").
 * Anywhere else it only makes sure that neither the example pictures nor records stored by an earlier build are part of the new one. See docs/environments.md, "Preview deployments".
 */
import { rmSync } from 'node:fs';
import { describeFailure } from './preview/failure';
import { prepareSampleImages } from './sample-images';

async function main() {
  prepareSampleImages();
  // Records stored by an earlier build may be old, or from the database of another environment.
  rmSync('.next/cache/fetch-cache', { recursive: true, force: true });
  // Nothing below is even loaded in Production or on a developer's computer.
  if (process.env.VERCEL_ENV !== 'preview') return;

  const { setUpPreviewDatabase } = await import('./preview/setup');
  for (const line of await setUpPreviewDatabase()) console.log(`[preview setup] ${line}`);
}

main().then(() => process.exit(0), (error) => {
  // Never the error itself: driver errors can contain the server address.
  console.error(`[preview setup] FAILED: ${describeFailure(error)}`);
  process.exit(1);
});
