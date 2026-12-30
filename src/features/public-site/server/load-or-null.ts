import 'server-only';
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { isDatabaseConfigured } from '@/server/environment';

/** All records of one page together may take this long. While building nobody waits for the page. */
const PAGE_LIMIT_MS = process.env.NEXT_PHASE === 'phase-production-build' ? 25_000 : 6_000;

/** The same moment for everything one page loads, so that waits do not add up. */
const getDeadline = cache(() => Date.now() + PAGE_LIMIT_MS);

/** A page that has to say "unavailable" is itself only kept this long: a page lives as long as its shortest-lived data. */
const markAsShortLived = unstable_cache(async () => true, ['unavailable'], { revalidate: 5 });

/** Stops waiting, not the work: records that arrive later are stored for the next visitor. */
async function waitUntil<T>(deadline: number, work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('it took too long')), Math.max(0, deadline - Date.now()));
  });
  try {
    return await Promise.race([work, limit]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Null means "cannot be read right now", which pages must show as unavailable.
 * It is never replaced by zeros or examples: a visitor would take them as real.
 * Visitors only see that something is unavailable; the cause goes to the server log.
 */
export async function loadOrNull<T>(what: string, load: () => Promise<T>): Promise<T | null> {
  if (isDatabaseConfigured()) {
    try {
      return await waitUntil(getDeadline(), load());
    } catch (error) {
      console.error(`[public-data] ${what} could not be loaded:`, error instanceof Error ? error.message : error);
    }
  }
  await markAsShortLived();
  return null;
}
