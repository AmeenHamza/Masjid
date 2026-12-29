import 'server-only';
import type { ClientSession } from 'mongoose';
import { unstable_cache } from 'next/cache';
import { recordHistory, type AdminActor } from '@/features/history/server/audit';
import { KARACHI_CENTRE } from '@/features/prayer-times/sun';
import { loadOrNull } from '@/features/public-site/server/load-or-null';
import { publicCache } from '@/features/public-site/server/public-cache';
import { revalidatePublicData } from '@/features/public-site/server/revalidate-public';
import { SiteOptions } from '@/features/site-options/models/SiteOptions';
import type { SiteOptions as Options, UnmarkedRule } from '@/features/site-options/options';
import { connectToDatabase } from '@/server/db/connect';

export type StoredOptions = { unmarkedAttendance?: UnmarkedRule; maghribMode?: 'automatic' | 'manual'; latitude?: number; longitude?: number; maghribMinutes?: number };

/** Straight from the database, for changes and for the reminders. */
export async function readSiteOptions(): Promise<Options> {
  await connectToDatabase();
  const saved = await SiteOptions.findById('site').lean<StoredOptions | null>();
  const place = saved?.latitude !== undefined && saved.longitude !== undefined ? { latitude: saved.latitude, longitude: saved.longitude } : null;
  return {
    unmarked: saved?.unmarkedAttendance ?? 'Present',
    maghrib: { mode: saved?.maghribMode ?? 'automatic', ...(place ?? KARACHI_CENTRE), minutes: saved?.maghribMinutes ?? 0, isPlaceholder: !place }
  };
}

const readSiteOptionsCached = unstable_cache(readSiteOptions, ['public-site-options'], publicCache('public-site-options'));

/** Null when they cannot be read: a time must not be shown without the minutes somebody added to it. */
export const getSiteOptions = () => loadOrNull('Site options', readSiteOptionsCached);

export async function saveSiteOptions(changes: StoredOptions, admin: AdminActor, session?: ClientSession) {
  const before = await SiteOptions.findById('site').session(session ?? null).lean<StoredOptions | null>();
  const after = await SiteOptions.findByIdAndUpdate('site', { $set: changes }, { upsert: true, new: true, session }).lean<StoredOptions>();
  await recordHistory([{ action: 'update', resource: 'site-options', before: { _id: 'site', ...before }, after: { ...after, _id: 'site' } }], admin, session);
}

export const revalidateSiteOptions = () => revalidatePublicData('site-options');
