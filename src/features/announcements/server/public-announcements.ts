import 'server-only';
import { unstable_cache } from 'next/cache';
import { getDays, isRunning, type ShownAnnouncement, type StoredAnnouncement } from '@/features/announcements/announcement';
import { getNotice, IMPORTANT, shortenNotice } from '@/features/announcements/notice';
import { Announcement } from '@/features/announcements/models/Announcement';
import { loadOrNull } from '@/features/public-site/server/load-or-null';
import { publicCache } from '@/features/public-site/server/public-cache';
import type { Locale } from '@/i18n/config';
import { formatCurrency, getTodayKey } from '@/lib/calculations';
import { connectToDatabase } from '@/server/db/connect';

const MAX_SHOWN = 5;

// The day is part of the key, so an announcement appears and ends on its day.
const readRunning = unstable_cache(async (today: string) => {
  await connectToDatabase();
  const items = await Announcement.find({ active: { $ne: false }, startDate: { $lte: new Date(today) }, endDate: { $gte: new Date(today) } })
    .sort({ startDate: -1, createdAt: -1 })
    .limit(MAX_SHOWN)
    .select('-addedBy -createdAt -updatedAt')
    .lean<StoredAnnouncement[]>();
  return JSON.parse(JSON.stringify(items)) as StoredAnnouncement[];
}, ['public-announcements'], publicCache('public-announcements'));

/** Newest first. Nothing is shown while they cannot be read. */
export async function getAnnouncements(locale: Locale): Promise<ShownAnnouncement[]> {
  const today = getTodayKey();
  const items = (await loadOrNull('Announcements', () => readRunning(today))) ?? [];
  const choose = (english?: string, urdu?: string) => (locale === 'ur' ? urdu || english : english || urdu) ?? '';

  return items.filter((item) => isRunning(item, today)).map((item) => {
    if (item.style === IMPORTANT) {
      const notice = getNotice(item, locale);
      return { id: String(item._id), style: item.style, ...shortenNotice(notice), amount: '', notice, ...getDays(item) };
    }
    const label = choose(item.buttonEn, item.buttonUr);
    return {
      id: String(item._id),
      style: item.style,
      title: choose(item.titleEn, item.titleUr),
      text: choose(item.textEn, item.textUr),
      amount: item.amount ? formatCurrency(item.amount, 'PKR', locale) : '',
      ...(label && item.buttonLink ? { button: { label, href: item.buttonLink } } : {}),
      ...getDays(item)
    };
  });
}
