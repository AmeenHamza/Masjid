import 'server-only';
import { sendNotification } from 'web-push';
import { PushMessage } from '@/features/notifications/models/PushMessage';
import { PushSubscription, type StoredSubscription } from '@/features/notifications/models/PushSubscription';
import { getPushSettings, type PushSettings } from '@/features/notifications/server/push-settings';
import type { Topic } from '@/features/notifications/topics';

/** Only these servers belong to browsers. Anything else is an address somebody made up. */
const PUSH_SERVERS = ['fcm.googleapis.com', 'push.services.mozilla.com', 'push.apple.com', 'notify.windows.com'];
const PARALLEL = 50;
const KEEP_SECONDS = 24 * 60 * 60;
const MAX_FAILURES = 5;

export type NewMessage = { topic: Topic; titleEn: string; bodyEn?: string; titleUr: string; bodyUr?: string; url?: string };

export function isPushServer(address: string) {
  const url = URL.canParse(address) ? new URL(address) : null;
  return url?.protocol === 'https:' && !url.port && !url.username && PUSH_SERVERS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`));
}

/** Sends to everybody who chose the topic and writes down the result. Null if `sourceKey` was already announced. */
export async function sendMessage(message: NewMessage, sentBy: string, sourceKey?: string) {
  const settings = await getPushSettings();
  if (!settings) return null;

  const record = await PushMessage.create({ ...message, sentBy, isAutomatic: Boolean(sourceKey), sourceKey }).catch((error) => {
    if ((error as { code?: number }).code === 11000) return null;
    throw error;
  });
  if (!record) return null;

  const counts = { delivered: 0, failed: 0, removed: 0 };
  // Newer prayer times replace the older ones on the screen; other messages stand side by side.
  const tag = message.topic === 'prayer-times' ? message.topic : record._id.toString();
  const url = message.url || '/';
  const texts = { en: { title: message.titleEn, body: message.bodyEn ?? '', url, tag }, ur: { title: message.titleUr, body: message.bodyUr ?? '', url, tag } };
  await inBatches(PushSubscription.find({ topics: message.topic }).lean().cursor() as AsyncIterable<unknown> as AsyncIterable<StoredSubscription>, async (subscription) => {
    const result = await deliver(subscription, texts[subscription.locale === 'ur' ? 'ur' : 'en'], settings);
    counts[result === 'refused' ? 'failed' : result] += 1;
  });

  await PushMessage.updateOne({ _id: record._id }, { $set: { ...counts, status: 'sent' } });
  return { _id: record._id, ...counts };
}

/** Works through a long list, some at a time. */
export async function inBatches<T>(items: AsyncIterable<T>, work: (item: T) => Promise<void>) {
  let batch: T[] = [];
  for await (const item of items) {
    batch.push(item);
    if (batch.length < PARALLEL) continue;
    await Promise.all(batch.map(work));
    batch = [];
  }
  await Promise.all(batch.map(work));
}

export type Notification = { title: string; body: string; url: string; tag: string };

/**
 * Sends to one browser and forgets it when it no longer exists. A trouble of
 * the push server itself is not held against a browser that gets several
 * reminders a day: an hour without service would otherwise remove everybody.
 * `refused` is such a trouble that was answered, so the message surely did not go out.
 */
export async function deliver(subscription: StoredSubscription, message: Notification, settings: PushSettings, { ttl = KEEP_SECONDS, isUrgent = false } = {}) {
  try {
    await sendNotification({ endpoint: subscription.endpoint, keys: subscription.keys }, JSON.stringify({ ...message, language: subscription.locale }), {
      vapidDetails: settings,
      TTL: ttl,
      timeout: 10_000,
      ...(isUrgent ? { urgency: 'high' as const } : {})
    });
    if (subscription.failures) await PushSubscription.updateOne({ _id: subscription._id }, { $set: { failures: 0 } });
    return 'delivered' as const;
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode;
    const isServerTrouble = !status || status === 429 || status >= 500;
    if (isUrgent && isServerTrouble) return status ? ('refused' as const) : ('failed' as const);
    if (status === 404 || status === 410 || (subscription.failures ?? 0) + 1 >= MAX_FAILURES) {
      await PushSubscription.deleteOne({ _id: subscription._id });
      return 'removed' as const;
    }
    await PushSubscription.updateOne({ _id: subscription._id }, { $inc: { failures: 1 } });
    return 'failed' as const;
  }
}

export async function countSubscribers(): Promise<Record<string, number>> {
  const rows = await PushSubscription.aggregate<{ _id: string; count: number }>([{ $unwind: '$topics' }, { $group: { _id: '$topics', count: { $sum: 1 } } }]);
  return Object.fromEntries(rows.map((row) => [row._id, row.count]));
}
