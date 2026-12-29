import 'server-only';
import { JobRun } from '@/features/notifications/models/JobRun';
import { PushSubscription, type StoredSubscription } from '@/features/notifications/models/PushSubscription';
import { LONGEST_REMINDER } from '@/features/notifications/reminders';
import { deliver, inBatches, type Notification } from '@/features/notifications/server/push-service';
import { getPushSettings } from '@/features/notifications/server/push-settings';
import { formatPrayerTime, type PrayerKey } from '@/features/prayer-times/prayer-activity';
import { getPrayersOfDay, getPrayerSlots, KARACHI_OFFSET_MS } from '@/features/prayer-times/prayer-moment';
import { readPrayerTimesOf } from '@/features/prayer-times/server/shown-times';
import { readSiteLayout } from '@/features/visibility/server/visibility';
import { getTodayKey } from '@/lib/calculations';
import { createTranslator } from 'next-intl';
import en from '../../../../messages/en.json';
import ur from '../../../../messages/ur.json';

const MINUTE_MS = 60_000;
export const REMINDER_JOB = 'reminders';

type Counts = { delivered: number; failed: number; removed: number };
type Clock = () => number;

function writeReminder(prayer: PrayerKey, time: string, locale: 'en' | 'ur'): Notification {
  const t = createTranslator({ locale, messages: (locale === 'ur' ? ur : en) as typeof en });
  return {
    title: t('push.reminderTitle', { prayer: t(`prayers.${prayer}`), time: formatPrayerTime(time, 'en') }),
    body: t('home.title'),
    url: '/',
    tag: `reminder-${prayer}`
  };
}

/**
 * Sends every reminder that is due and not sent yet. It may be called at any
 * time, as often as wanted and twice at once: before a reminder is sent, it is
 * written down in one step that only one caller can win. Should the server stop
 * right after that, one reminder is lost rather than sent twice. Only when the
 * browser company clearly refused it for now, the next call tries again.
 */
export async function sendDueReminders(clock: Clock = Date.now): Promise<Counts | null> {
  const settings = await getPushSettings();
  if (!settings) return null;

  const now = clock();
  const day = getTodayKey(new Date(now));
  const [times, { hidden }] = await Promise.all([readPrayerTimesOf(day), readSiteLayout()]);
  const counts: Counts = { delivered: 0, failed: 0, removed: 0 };
  const midnight = Date.parse(`${day}T00:00:00Z`) - KARACHI_OFFSET_MS;
  const slots = hidden.includes('home-prayer-times') ? {} : getPrayerSlots(times);

  for (const prayer of getPrayersOfDay(slots, new Date(now + KARACHI_OFFSET_MS))) {
    const start = midnight + slots[prayer]! * MINUTE_MS;
    const minutesLeft = (start - now) / MINUTE_MS;
    if (minutesLeft <= 0 || minutesLeft > LONGEST_REMINDER) continue;

    const messages = { en: writeReminder(prayer, times[prayer], 'en'), ur: writeReminder(prayer, times[prayer], 'ur') };
    const isDue = { 'reminders.prayers': prayer, 'reminders.minutes': { $gte: minutesLeft }, [`reminded.${prayer}`]: { $ne: day } };
    await inBatches(PushSubscription.find(isDue).lean().cursor() as AsyncIterable<unknown> as AsyncIterable<StoredSubscription>, async (subscription) => {
      const secondsLeft = Math.floor((start - clock()) / 1000);
      if (secondsLeft < 1) return;
      const claim = await PushSubscription.updateOne({ _id: subscription._id, ...isDue }, { $set: { [`reminded.${prayer}`]: day } }, { timestamps: false });
      if (!claim.modifiedCount) return;
      // The push server drops it when the phone is not reached before the prayer starts.
      const result = await deliver(subscription, messages[subscription.locale === 'ur' ? 'ur' : 'en'], settings, { ttl: secondsLeft, isUrgent: true });
      if (result === 'refused') await PushSubscription.updateOne({ _id: subscription._id }, { $unset: { [`reminded.${prayer}`]: 1 } }, { timestamps: false });
      counts[result === 'refused' ? 'failed' : result] += 1;
    });
  }

  const hasSent = counts.delivered + counts.failed + counts.removed > 0;
  await JobRun.updateOne({ _id: REMINDER_JOB }, { $set: { lastRunAt: new Date(now), ...(hasSent ? { ...counts, lastSentAt: new Date(now) } : {}) } }, { upsert: true });
  return counts;
}
