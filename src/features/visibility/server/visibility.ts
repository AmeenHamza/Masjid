import 'server-only';
import { unstable_cache } from 'next/cache';
import { notFound } from 'next/navigation';
import { recordHistory, type AdminActor } from '@/features/history/server/audit';
import { SiteVisibility } from '@/features/visibility/models/SiteVisibility';
import { completeOrder, PUBLIC_PARTS, type MovableSection, type PublicPage, type PublicPart } from '@/features/visibility/public-parts';
import { loadOrNull } from '@/features/public-site/server/load-or-null';
import { publicCache } from '@/features/public-site/server/public-cache';
import { revalidatePublicData } from '@/features/public-site/server/revalidate-public';
import { connectToDatabase, withTransaction } from '@/server/db/connect';

type Stored = { hidden?: string[]; homeOrder?: string[] } | null;
export type SiteLayout = { hidden: PublicPart[]; homeOrder: MovableSection[] };

export async function readSiteLayout(): Promise<SiteLayout> {
  await connectToDatabase();
  const saved = await SiteVisibility.findById('site').lean<Stored>();
  return { hidden: PUBLIC_PARTS.filter((part) => saved?.hidden?.includes(part)), homeOrder: completeOrder(saved?.homeOrder) };
}

const readSiteLayoutCached = unstable_cache(readSiteLayout, ['public-site-layout'], publicCache('public-visibility'));

/** What is hidden and the order of Home. Null when it cannot be read: then nothing that could be hidden may be shown. */
export const getSiteLayout = () => loadOrNull('What is hidden', readSiteLayoutCached);

export const getHiddenParts = async () => (await getSiteLayout())?.hidden ?? null;

/** The records of a public page. A hidden page does not exist for visitors; null means unavailable. */
export async function loadPublicPage<T>(page: PublicPage, load: () => Promise<T | null>): Promise<T | null> {
  const hidden = await getHiddenParts();
  if (hidden?.includes(page)) notFound();
  return hidden ? await load() : null;
}

/** Without `homeOrder`, the order stays as it is. */
export async function saveSiteLayout({ hidden, homeOrder }: { hidden: PublicPart[]; homeOrder?: MovableSection[] }, admin: AdminActor) {
  await withTransaction(async (session) => {
    const before = await SiteVisibility.findById('site').session(session ?? null).lean<Stored>();
    await SiteVisibility.findByIdAndUpdate('site', { hidden, ...(homeOrder ? { homeOrder } : {}) }, { upsert: true, session });
    const toHistory = (parts: readonly string[], order?: readonly string[]) => ({ _id: 'site', hidden: parts.join(', '), homeOrder: completeOrder(order).join(', ') });
    const after = toHistory(hidden, homeOrder ?? before?.homeOrder);
    await recordHistory([{ action: 'update', resource: 'visibility', before: toHistory(before?.hidden ?? [], before?.homeOrder), after }], admin, session);
  });
  revalidatePublicData('visibility');
}
