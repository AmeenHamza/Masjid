import 'server-only';
import { unstable_cache } from 'next/cache';
import { isDatabaseConfigured } from '@/server/environment';

/** Saving in the admin panel renews the pages at once; this only catches changes made elsewhere. */
export const PUBLIC_CACHE_SECONDS = 300;

/** A page that has to say "unavailable" is itself only kept this long: a page lives as long as its shortest-lived data. */
const markAsShortLived = unstable_cache(async () => true, ['unavailable'], { revalidate: 5 });

/**
 * Null means "cannot be read right now", which pages must show as unavailable.
 * It is never replaced by zeros or examples: a visitor would take them as real.
 * Visitors only see that something is unavailable; the cause goes to the server log.
 */
export async function loadOrNull<T>(what: string, load: () => Promise<T>): Promise<T | null> {
  if (isDatabaseConfigured()) {
    try {
      return await load();
    } catch (error) {
      console.error(`[public-data] ${what} could not be loaded:`, error instanceof Error ? error.message : error);
    }
  }
  await markAsShortLived();
  return null;
}
