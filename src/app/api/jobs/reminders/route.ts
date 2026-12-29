import { createHash, timingSafeEqual } from 'node:crypto';
import { sendDueReminders } from '@/features/notifications/server/send-reminders';
import { apiError, handleErrors, json } from '@/lib/api';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const SHORTEST_SECRET = 16;
const hash = (text: string) => createHash('sha256').update(text).digest();

/** Called every minute by a scheduler, which proves itself with "Authorization: Bearer <CRON_SECRET>". docs/notifications.md */
const run = handleErrors(async (request: Request) => {
  const secret = process.env.CRON_SECRET ?? '';
  if (secret.length < SHORTEST_SECRET) return apiError('This job is not set up', 503);
  // Hashes have the same length, so the comparison takes the same time whatever was sent.
  if (!timingSafeEqual(hash(request.headers.get('authorization') ?? ''), hash(`Bearer ${secret}`))) return apiError('Unauthorized', 401);
  const result = await sendDueReminders();
  return result ? json({ ok: true, ...result }) : apiError('Notifications are not set up', 503);
});

export const GET = run;
export const POST = run;
