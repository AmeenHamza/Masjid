import 'server-only';
import { hasValidDays, type StoredAnnouncement } from '@/features/announcements/announcement';
import { Announcement } from '@/features/announcements/models/Announcement';
import { getMissingTitles } from '@/features/announcements/notice';
import { apiError } from '@/lib/api';
import { connectToDatabase } from '@/server/db/connect';

/** What the fields alone cannot say. For a change, `id` is the announcement: it is checked as it will be. Null when all is well. */
export async function checkAnnouncement(sent: object, id?: string) {
  if (!hasValidDays(sent)) return apiError('The last day cannot be before the first day.', 400);
  let whole = sent;
  if (id) {
    await connectToDatabase();
    const stored = await Announcement.findById(id).lean<StoredAnnouncement | null>();
    if (!stored) return null;
    whole = { ...stored, ...sent };
  }
  const missing = getMissingTitles(whole);
  return missing.length ? apiError('Validation failed', 400, { fieldErrors: Object.fromEntries(missing.map((name) => [name, ['Required']])) }) : null;
}
