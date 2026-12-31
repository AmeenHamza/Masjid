import 'server-only';
import { createTranslator } from 'next-intl';
import { isRunning, type StoredAnnouncement } from '@/features/announcements/announcement';
import { getNotice, IMPORTANT, shortenNotice } from '@/features/announcements/notice';
import type { AdminActor } from '@/features/history/server/audit';
import { sendMessage, type NewMessage } from '@/features/notifications/server/push-service';
import { getPushSettings } from '@/features/notifications/server/push-settings';
import { formatPrayerTime, type PrayerKey } from '@/features/prayer-times/prayer-activity';
import { PRAYERS } from '@/features/prayer-times/prayer-moment';
import { readPrayerTimesOf } from '@/features/prayer-times/server/shown-times';
import { getHiddenParts } from '@/features/visibility/server/visibility';
import { getTodayKey } from '@/lib/calculations';
import { runLater } from '@/server/run-later';
import en from '../../../../messages/en.json';
import ur from '../../../../messages/ur.json';

type Times = Partial<Record<PrayerKey, string>>;

export function describeTimeChange(before: Times, after: Times): Pick<NewMessage, 'titleEn' | 'bodyEn' | 'titleUr' | 'bodyUr'> | null {
  const changed = PRAYERS.filter((key) => after[key] && after[key] !== before[key]);
  // The very first timetable is not a change.
  if (!before.fajr || !changed.length) return null;
  const list = (messages: typeof en, separator: string) => changed.map((key) => `${messages.prayers[key]} ${formatPrayerTime(after[key], 'en')}`).join(separator);
  return { titleEn: en.push.timesChanged, bodyEn: list(en, ', '), titleUr: ur.push.timesChanged, bodyUr: list(ur as typeof en, '، ') };
}

/**
 * Does a change and tells visitors which of the times shown on the site are
 * new. Both times are those of the same day, so the step Maghrib takes by
 * itself every day is never told.
 */
export async function changePrayerTimes<T>(admin: AdminActor, change: () => Promise<T>): Promise<T> {
  if (!(await getPushSettings())) return await change();
  const day = getTodayKey();
  const before = await readPrayerTimesOf(day);
  const result = await change();
  const news = describeTimeChange(before, await readPrayerTimesOf(day));
  if (news) {
    runLater('Notification of prayer times', async () => {
      const hidden = await getHiddenParts();
      if (!hidden || hidden.includes('home-prayer-times')) return;
      await sendMessage({ topic: 'prayer-times', url: '/', ...news }, admin.email, `prayer-times:${Date.now()}`);
    });
  }
  return result;
}

const shorten = (text = '', length = 160) => (text.length > length ? `${text.slice(0, length - 1).trimEnd()}…` : text);

function getWords(item: StoredAnnouncement, locale: 'en' | 'ur') {
  if (item.style === IMPORTANT) return shortenNotice(getNotice(item, locale));
  return locale === 'ur' ? { title: item.titleUr, text: item.textUr } : { title: item.titleEn, text: item.textEn };
}

/** Once per announcement: when it is saved while visitors can see it. */
export function notifyAnnouncement(item: StoredAnnouncement, admin: AdminActor) {
  if (!isRunning(item, getTodayKey())) return;
  const [en, ur] = [getWords(item, 'en'), getWords(item, 'ur')];
  runLater('Notification of an announcement', () => sendMessage(
    { topic: 'announcements', titleEn: en.title, bodyEn: shorten(en.text), titleUr: ur.title, bodyUr: shorten(ur.text), url: '/' },
    admin.email,
    `announcement:${item._id}`
  ));
}

/** Once, when a project is added. */
export function notifyNewProject(project: { _id: unknown; title: string }, admin: AdminActor) {
  runLater('Notification of a project', async () => {
    const hidden = await getHiddenParts();
    if (!hidden || hidden.includes('projects')) return;
    const title = (locale: 'en' | 'ur') => createTranslator({ locale, messages: (locale === 'ur' ? ur : en) as typeof en, namespace: 'push' })('newProject', { title: project.title });
    await sendMessage({ topic: 'projects', titleEn: title('en'), titleUr: title('ur'), url: '/projects' }, admin.email, `project:${project._id}`);
  });
}
