import 'server-only';
import { revalidateTag, unstable_cache } from 'next/cache';
import { notFound } from 'next/navigation';
import { recordHistory, type AdminActor } from '@/features/history/server/audit';
import { SiteVisibility } from '@/features/visibility/models/SiteVisibility';
import { PUBLIC_PARTS, type PublicPage, type PublicPart } from '@/features/visibility/public-parts';
import { loadOrNull, PUBLIC_CACHE_SECONDS } from '@/features/public-site/server/load-or-null';
import { connectToDatabase, withTransaction } from '@/server/db/connect';

const TAG = 'public-visibility';

export async function readHiddenParts(): Promise<PublicPart[]> {
  await connectToDatabase();
  const saved = await SiteVisibility.findById('site').lean<{ hidden?: string[] } | null>();
  return PUBLIC_PARTS.filter((part) => saved?.hidden?.includes(part));
}

const readHiddenPartsCached = unstable_cache(readHiddenParts, [TAG], { revalidate: PUBLIC_CACHE_SECONDS, tags: [TAG] });

/** Null when it cannot be read. Then nothing that could be hidden may be shown. */
export const getHiddenParts = () => loadOrNull('What is hidden', readHiddenPartsCached);

/** The records of a public page. A hidden page does not exist for visitors; null means unavailable. */
export async function loadPublicPage<T>(page: PublicPage, load: () => Promise<T | null>): Promise<T | null> {
  const hidden = await getHiddenParts();
  if (hidden?.includes(page)) notFound();
  return hidden ? await load() : null;
}

export async function saveHiddenParts(hidden: PublicPart[], admin: AdminActor) {
  await withTransaction(async (session) => {
    const before = await SiteVisibility.findById('site').session(session ?? null).lean<{ hidden?: string[] } | null>();
    await SiteVisibility.findByIdAndUpdate('site', { hidden }, { upsert: true, session });
    const toHistory = (parts: readonly string[]) => ({ _id: 'site', hidden: parts.join(', ') });
    await recordHistory([{ action: 'update', resource: 'visibility', before: toHistory(before?.hidden ?? []), after: toHistory(hidden) }], admin, session);
  });
  revalidateTag(TAG);
}
