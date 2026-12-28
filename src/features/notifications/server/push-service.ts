import 'server-only';
import { sendNotification } from 'web-push';
import { PushMessage } from '@/features/notifications/models/PushMessage';
import { PushSubscription, type StoredSubscription } from '@/features/notifications/models/PushSubscription';
import type { Topic } from '@/features/notifications/topics';

/** Only these servers belong to browsers. Anything else is an address somebody made up. */
const PUSH_SERVERS = ['fcm.googleapis.com', 'push.services.mozilla.com', 'push.apple.com', 'notify.windows.com'];
const PARALLEL = 50;
const KEEP_SECONDS = 24 * 60 * 60;
const MAX_FAILURES = 5;

export type NewMessage = { topic: Topic; titleEn: string; bodyEn?: string; titleUr: string; bodyUr?: string; url?: string };

/** Null while the three settings are missing, which turns notifications off everywhere. */
export function getPushSettings(env: Record<string, string | undefined> = process.env) {
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey, VAPID_SUBJECT: subject } = env;
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null;
}

export function isPushServer(address: string) {
  const url = URL.canParse(address) ? new URL(address) : null;
  return url?.protocol === 'https:' && !url.port && !url.username && PUSH_SERVERS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`));
}

/** Sends to everybody who chose the topic and writes down the result. Null if `sourceKey` was already announced. */
export async function sendMessage(message: NewMessage, sentBy: string, sourceKey?: string) {
  const settings = getPushSettings();
  if (!settings) return null;

  const record = await PushMessage.create({ ...message, sentBy, isAutomatic: Boolean(sourceKey), sourceKey }).catch((error) => {
    if ((error as { code?: number }).code === 11000) return null;
    throw error;
  });
  if (!record) return null;

  const counts = { delivered: 0, failed: 0, removed: 0 };
  const send = async (subscription: StoredSubscription) => {
    counts[await deliver(subscription, message, record._id.toString(), settings)] += 1;
  };

  let batch: StoredSubscription[] = [];
  for await (const subscription of PushSubscription.find({ topics: message.topic }).lean().cursor()) {
    batch.push(subscription as unknown as StoredSubscription);
    if (batch.length < PARALLEL) continue;
    await Promise.all(batch.map(send));
    batch = [];
  }
  await Promise.all(batch.map(send));

  await PushMessage.updateOne({ _id: record._id }, { $set: { ...counts, status: 'sent' } });
  return { _id: record._id, ...counts };
}

type PushSettings = NonNullable<ReturnType<typeof getPushSettings>>;

async function deliver(subscription: StoredSubscription, message: NewMessage, id: string, settings: PushSettings) {
  const isUrdu = subscription.locale === 'ur';
  const payload = JSON.stringify({
    title: isUrdu ? message.titleUr : message.titleEn,
    body: (isUrdu ? message.bodyUr : message.bodyEn) ?? '',
    url: message.url || '/',
    // Newer prayer times replace the older ones on the screen; other messages stand side by side.
    tag: message.topic === 'prayer-times' ? message.topic : id,
    language: subscription.locale
  });

  try {
    await sendNotification({ endpoint: subscription.endpoint, keys: subscription.keys }, payload, {
      vapidDetails: settings,
      TTL: KEEP_SECONDS,
      timeout: 10_000
    });
    if (subscription.failures) await PushSubscription.updateOne({ _id: subscription._id }, { $set: { failures: 0 } });
    return 'delivered' as const;
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode;
    const isGone = status === 404 || status === 410 || (subscription.failures ?? 0) + 1 >= MAX_FAILURES;
    if (isGone) {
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
