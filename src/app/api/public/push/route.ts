import { headers } from 'next/headers';
import { z } from 'zod';
import { PushSubscription } from '@/features/notifications/models/PushSubscription';
import { REMINDER_MINUTES } from '@/features/notifications/reminders';
import { isPushServer } from '@/features/notifications/server/push-service';
import { getPushSettings } from '@/features/notifications/server/push-settings';
import { TOPICS } from '@/features/notifications/topics';
import { apiError, handleErrors, json } from '@/lib/api';
import { rateLimit } from '@/lib/rate-limit';
import { PRAYERS } from '@/features/prayer-times/prayer-moment';
import type { PrayerKey } from '@/features/prayer-times/prayer-activity';
import { isWithinLimit } from '@/server/db/visitor-limit';

export const dynamic = 'force-dynamic';

const endpoint = z.string().max(1000).refine(isPushServer, 'Not a notification address of a browser');
const subscriptionSchema = z.object({
  endpoint,
  keys: z.object({ p256dh: z.string().regex(/^[\w-]{80,100}=*$/), auth: z.string().regex(/^[\w-]{16,32}=*$/) }),
  topics: z.array(z.enum(TOPICS)).max(TOPICS.length),
  // Absent in pages that were opened before reminders existed: what is saved then stays.
  reminders: z.object({
    prayers: z.array(z.enum(PRAYERS as [PrayerKey, ...PrayerKey[]])).max(PRAYERS.length),
    minutes: z.number().refine((minutes) => (REMINDER_MINUTES as readonly number[]).includes(minutes))
  }).optional(),
  locale: z.enum(['en', 'ur'])
});
/** A browser may change its address by itself; only the browser knows the old one. */
const renewalSchema = subscriptionSchema.pick({ endpoint: true, keys: true }).extend({ replaces: endpoint });

async function readBody(request: Request) {
  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  // Generous, because everybody in the masjid may share one address on a Friday.
  if (!rateLimit(`push:${ip}`, 60, 60_000).allowed) return { error: apiError('Too many requests', 429) };
  if (!(await getPushSettings())) return { error: apiError('Notifications are not set up', 503) };
  if (!(await isWithinLimit('push', ip, 300, 3_600))) return { error: apiError('Too many requests', 429) };
  return { body: await request.json().catch(() => null) };
}

export const POST = handleErrors(async (request: Request) => {
  const { body, error } = await readBody(request);
  if (error) return error;

  const renewal = renewalSchema.safeParse(body);
  if (renewal.success) {
    const { replaces, ...values } = renewal.data;
    const updated = await PushSubscription.updateOne({ endpoint: replaces }, { $set: values });
    return updated.matchedCount ? json({ ok: true }) : apiError('Unknown subscription', 404);
  }

  const parsed = subscriptionSchema.safeParse(body);
  if (!parsed.success || !(parsed.data.topics.length || parsed.data.reminders?.prayers.length)) return apiError('Validation failed', 400);
  await PushSubscription.updateOne({ endpoint: parsed.data.endpoint }, { $set: { ...parsed.data, failures: 0 } }, { upsert: true });
  return json({ ok: true });
});

export const DELETE = handleErrors(async (request: Request) => {
  const { body, error } = await readBody(request);
  if (error) return error;
  const parsed = z.object({ endpoint }).safeParse(body);
  if (!parsed.success) return apiError('Validation failed', 400);
  await PushSubscription.deleteOne({ endpoint: parsed.data.endpoint });
  return json({ ok: true });
});
