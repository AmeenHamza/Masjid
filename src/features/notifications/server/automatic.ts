import 'server-only';
import { createTranslator } from 'next-intl';
import { isRunning, type StoredAnnouncement } from '@/features/announcements/announcement';
import type { AdminActor } from '@/features/history/server/audit';
import { getPushSettings, sendMessage, type NewMessage } from '@/features/notifications/server/push-service';
import { PrayerTimes } from '@/features/prayer-times/models/PrayerTimes';
import { formatPrayerTime, type PrayerKey } from '@/features/prayer-times/prayer-activity';
import { ACTIVE_FIRST } from '@/features/prayer-times/server/prayer-times-service';
import { getHiddenParts } from '@/features/visibility/server/visibility';
import { getTodayKey } from '@/lib/calculations';
import { runLater } from '@/server/run-later';
import en from '../../../../messages/en.json';
import ur from '../../../../messages/ur.json';

// Maghrib follows the sun and changes nearly every day, so it is not news.
const WATCHED = ['fajr', 'zohar', 'asr', 'isha', 'juma'] as const satisfies PrayerKey[];
type Times = Partial<Record<PrayerKey, string>> | null;

const readActiveTimes = () => PrayerTimes.findOne().sort(ACTIVE_FIRST).select(WATCHED.join(' ')).lean<Times>();

export function describeTimeChange(before: Times, after: Times): Pick<NewMessage, 'titleEn' | 'bodyEn' | 'titleUr' | 'bodyUr'> | null {
  const changed = WATCHED.filter((key) => after?.[key] && after[key] !== before?.[key]);
  if (!before || !changed.length) return null;
  const list = (messages: typeof en, separator: string) => changed.map((key) => `${messages.prayers[key]} ${formatPrayerTime(after?.[key], 'en')}`).join(separator);
  return { titleEn: en.push.timesChanged, bodyEn: list(en, ', '), titleUr: ur.push.timesChanged, bodyUr: list(ur as typeof en, '، ') };
}

/** Does a change to the timetables and tells visitors which of the times shown on the site are new. */
export async function changePrayerTimes<T>(admin: AdminActor, change: () => Promise<T>): Promise<T> {
  if (!getPushSettings()) return await change();
  const before = await readActiveTimes();
  const result = await change();
  const news = describeTimeChange(before, await readActiveTimes());
  if (news) runLater('Notification of prayer times', () => sendMessage({ topic: 'prayer-times', url: '/', ...news }, admin.email, `prayer-times:${Date.now()}`));
  return result;
}

const shorten = (text = '', length = 160) => (text.length > length ? `${text.slice(0, length - 1).trimEnd()}…` : text);

/** Once per announcement: when it is saved while visitors can see it. */
export function notifyAnnouncement(item: StoredAnnouncement, admin: AdminActor) {
  if (!getPushSettings() || !isRunning(item, getTodayKey())) return;
  runLater('Notification of an announcement', () => sendMessage(
    { topic: 'announcements', titleEn: item.titleEn, bodyEn: shorten(item.textEn), titleUr: item.titleUr, bodyUr: shorten(item.textUr), url: '/' },
    admin.email,
    `announcement:${item._id}`
  ));
}

/** Once, when a project is added. */
export function notifyNewProject(project: { _id: unknown; title: string }, admin: AdminActor) {
  if (!getPushSettings()) return;
  runLater('Notification of a project', async () => {
    const hidden = await getHiddenParts();
    if (!hidden || hidden.includes('projects')) return;
    const title = (locale: 'en' | 'ur') => createTranslator({ locale, messages: (locale === 'ur' ? ur : en) as typeof en, namespace: 'push' })('newProject', { title: project.title });
    await sendMessage({ topic: 'projects', titleEn: title('en'), titleUr: title('ur'), url: '/projects' }, admin.email, `project:${project._id}`);
  });
}
