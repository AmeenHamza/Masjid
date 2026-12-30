import 'server-only';
import { revalidateTag } from 'next/cache';
import { secondTag } from '@/features/public-site/server/public-cache';
import { runLater } from '@/server/run-later';

// Maps an admin resource collection key to the public-data cache tag(s) that
// need to be invalidated whenever an item in that collection is created,
// updated, or deleted. Some collections also feed the homepage summary
// metrics, so those get an extra tag.
const collectionTags: Record<string, string[]> = {
  'prayer-times': ['public-prayer-times'],
  'income-records': ['public-income-records', 'public-summary-metrics'],
  'expense-records': ['public-expense-records', 'public-summary-metrics'],
  'shop-records': ['public-shop-records', 'public-summary-metrics'],
  donations: ['public-donation-records', 'public-summary-metrics'],
  'ramadan-donations': ['public-ramadan-donation-records'],
  'ramadan-expenses': ['public-ramadan-expense-records'],
  'fitrah-records': ['public-fitrah-records', 'public-summary-metrics'],
  projects: ['public-projects', 'public-summary-metrics'],
  gallery: ['public-gallery'],
  'hero-slides': ['public-hero-slides'],
  announcements: ['public-announcements'],
  settings: ['public-site-settings'],
  'site-options': ['public-site-options', 'public-staff-records'],
  visibility: ['public-visibility'],
  'home-content': ['public-home-content'],
  'staff-records': ['public-staff-records']
};

/** A page that was being built while the record changed can still be stored with the old record just after the first call. */
const SECOND_CALL_MS = 2_000;

export function revalidatePublicData(collection: string) {
  const tags = collectionTags[collection];
  if (!tags) return;
  for (const tag of tags) revalidateTag(tag);
  runLater('Second clearing of public pages', async () => {
    await new Promise((resolve) => setTimeout(resolve, SECOND_CALL_MS));
    for (const tag of tags) revalidateTag(secondTag(tag));
  });
}
