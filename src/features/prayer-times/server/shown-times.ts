import 'server-only';
import { getMaghrib } from '@/features/prayer-times/maghrib';
import { PrayerTimes } from '@/features/prayer-times/models/PrayerTimes';
import { parsePrayerTimeToMinutes, type PrayerKey } from '@/features/prayer-times/prayer-activity';
import { ACTIVE_FIRST } from '@/features/prayer-times/server/prayer-times-service';
import type { MaghribRule } from '@/features/site-options/options';
import { readSiteOptions } from '@/features/site-options/server/site-options';
import { connectToDatabase } from '@/server/db/connect';

export type PublicPrayerTimes = Record<PrayerKey, string>;
type StoredTimes = Partial<Record<PrayerKey, string>>;

export async function readActiveTimes(): Promise<StoredTimes> {
  await connectToDatabase();
  const active = await PrayerTimes.findOne().sort(ACTIVE_FIRST).select('fajr zohar asr maghrib isha juma').lean<StoredTimes & { _id?: unknown } | null>();
  if (!active) return {};
  const { fajr, zohar, asr, maghrib, isha, juma } = active;
  return { fajr, zohar, asr, maghrib, isha, juma };
}

/**
 * The times of a day as every page and reminder shows them. Times that are
 * missing or cannot be read are empty, never 12:00 AM.
 */
export function buildPrayerTimes(stored: StoredTimes, rule: MaghribRule | undefined, day: string): PublicPrayerTimes {
  // Midnight was the old stand-in for "not set"; no prayer starts then.
  const known = (value: string | undefined) => (value && parsePrayerTimeToMinutes(value) ? value : '');
  const maghrib = rule?.mode === 'automatic' ? getMaghrib(day, rule) : rule && stored.maghrib;
  return { fajr: known(stored.fajr), zohar: known(stored.zohar), asr: known(stored.asr), maghrib: known(maghrib), isha: known(stored.isha), juma: known(stored.juma) };
}

/** Straight from the database, for the reminders and to notice what a change did. */
export async function readPrayerTimesOf(day: string) {
  const [stored, options] = await Promise.all([readActiveTimes(), readSiteOptions()]);
  return buildPrayerTimes(stored, options.maghrib, day);
}
