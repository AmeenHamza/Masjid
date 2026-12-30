import { z } from 'zod';
import { requirePermission } from '@/features/auth/server/authorize';
import { recordHistory } from '@/features/history/server/audit';
import { PushMessage } from '@/features/notifications/models/PushMessage';
import { countSubscribers, sendMessage } from '@/features/notifications/server/push-service';
import { getPushSettings } from '@/features/notifications/server/push-settings';
import { TOPICS } from '@/features/notifications/topics';
import { apiError, handleErrors, json } from '@/lib/api';
import { rateLimit } from '@/lib/rate-limit';
import { connectToDatabase } from '@/server/db/connect';

export const dynamic = 'force-dynamic';
/** Sending to everybody can take a while. */
export const maxDuration = 60;

const HISTORY_LENGTH = 50;
const text = (max: number) => z.string().trim().max(max);
const messageSchema = z.object({
  topic: z.enum(TOPICS),
  titleEn: text(80).min(1),
  bodyEn: text(300).default(''),
  titleUr: text(80).min(1),
  bodyUr: text(300).default(''),
  // A page of this site only.
  url: z.string().max(200).regex(/^\/(?![/\\])[^\s\\]*$/).default('/')
});

export const GET = handleErrors(async () => {
  await requirePermission('notifications', 'view');
  await connectToDatabase();
  const [subscribers, history] = await Promise.all([countSubscribers(), PushMessage.find().sort({ createdAt: -1 }).limit(HISTORY_LENGTH).select('-sourceKey').lean()]);
  return json({ ok: true, isSetUp: Boolean(await getPushSettings()), subscribers, history });
});

export const POST = handleErrors(async (request: Request) => {
  const session = await requirePermission('notifications', 'add');
  const parsed = messageSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError('Validation failed', 400, parsed.error.flatten());
  if (!(await getPushSettings())) return apiError('Notifications are not set up', 503);
  if (!rateLimit(`push-send:${session.id}`, 5, 60_000).allowed) return apiError('Rate limit exceeded', 429);

  await connectToDatabase();
  const message = await sendMessage(parsed.data, session.email);
  if (message) await recordHistory([{ action: 'create', resource: 'notifications', after: { _id: message._id, ...parsed.data } }], session);
  return json({ ok: true, message }, { status: 201 });
});
