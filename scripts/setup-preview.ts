/**
 * Prepares the test database during a Vercel Preview build (part of "npm run build").
 * Does nothing anywhere else. See docs/environments.md, "Preview deployments".
 */
import { describeFailure } from './preview/failure';

async function main() {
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
