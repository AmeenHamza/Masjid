import { requirePermission, requireSuperAdmin } from '@/features/auth/server/authorize';
import { JobRun } from '@/features/notifications/models/JobRun';
import { PushSubscription } from '@/features/notifications/models/PushSubscription';
import { REMINDER_JOB, sendDueReminders } from '@/features/notifications/server/send-reminders';
import { apiError, handleErrors, json } from '@/lib/api';
import { rateLimit } from '@/lib/rate-limit';
import { connectToDatabase } from '@/server/db/connect';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export const GET = handleErrors(async () => {
  await requirePermission('notifications', 'view');
  await connectToDatabase();
  const [run, people] = await Promise.all([
    JobRun.findById(REMINDER_JOB).lean<{ lastRunAt: Date } | null>(),
    PushSubscription.countDocuments({ 'reminders.prayers.0': { $exists: true } })
  ]);
  return json({ ok: true, people, lastRunAt: run?.lastRunAt ?? null, checkedAt: new Date() });
});

/** The same check the scheduler does, for trying it out. Nobody is reminded twice because of it. */
export const POST = handleErrors(async () => {
  const session = await requireSuperAdmin();
  if (!rateLimit(`reminders:${session.id}`, 6, 60_000).allowed) return apiError('Rate limit exceeded', 429);
  const result = await sendDueReminders();
  return result ? json({ ok: true, ...result }) : apiError('Notifications are not set up', 503);
});
