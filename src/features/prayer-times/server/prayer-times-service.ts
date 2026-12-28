import 'server-only';
import type { ClientSession } from 'mongoose';
import { recordHistory, type AdminActor } from '@/features/history/server/audit';
import { withTransaction } from '@/server/db/connect';
import { PrayerTimes } from '@/features/prayer-times/models/PrayerTimes';
import { minutesToCanonical24, parsePrayerTimeToMinutes } from '@/features/prayer-times/prayer-activity';

const REQUIRED = ['fajr', 'zohar', 'asr', 'isha'] as const;

/**
 * Converts the submitted times to 24-hour form in place. Maghrib is dropped:
 * it always comes from the Aladhan API and cannot be set by an admin.
 * With `partial`, only the times that were sent are checked.
 */
export function normalizePrayerTimes(body: Record<string, unknown>, { partial = false } = {}) {
  delete body.maghrib;

  for (const key of [...REQUIRED, 'juma'] as const) {
    if (partial && !Object.hasOwn(body, key)) continue;
    const raw = String(body[key] ?? '').trim();

    if (!raw && key === 'juma') {
      body[key] = '';
      continue;
    }
    if (!raw && partial) return { ok: false as const, message: `${key} time cannot be empty.` };

    const minutes = parsePrayerTimeToMinutes(raw);
    if (minutes === null) {
      return { ok: false as const, message: `Invalid ${key} time. Use 4:15 PM or 16:15.` };
    }
    body[key] = minutesToCanonical24(minutes);
  }

  return { ok: true as const };
}

/**
 * Older timetables are kept as history, so one has to be the active one: the
 * timetable saved last, whatever its date. That is what the site showed when
 * every save deleted the others.
 */
export const ACTIVE_FIRST = { updatedAt: -1, _id: -1 } as const;

/** Saves the timetable for its date: updates that date if it exists, otherwise adds it. Never deletes. */
export async function savePrayerTimes(data: Record<string, unknown>, admin: AdminActor, check?: (exists: boolean) => void) {
  return await withTransaction((session) => saveForDate(data, admin, session, check));
}

async function saveForDate(data: Record<string, unknown>, admin: AdminActor, session?: ClientSession, check?: (exists: boolean) => void) {
  // Each date can be stored only once, so a deleted timetable for it is
  // brought back with the new times. The old times stay in the change history.
  const existing = await PrayerTimes.findOne({ dateKey: data.dateKey })
    .setOptions({ withDeleted: true })
    .session(session ?? null)
    .lean<Record<string, unknown> | null>();

  // Replacing a deleted timetable is a new one to the person saving it.
  check?.(Boolean(existing && !existing.deletedAt));

  if (existing) {
    const item = await PrayerTimes.findByIdAndUpdate(
      existing._id,
      { $set: { ...data, addedBy: admin.id }, $unset: { deletedAt: 1, deletedBy: 1, deleteGroup: 1 } },
      { new: true, session, withDeleted: true }
    );
    if (existing.deletedAt) await recordHistory([{ action: 'restore', resource: 'prayer-times', before: existing }], admin, session);
    await recordHistory([{ action: 'update', resource: 'prayer-times', before: existing, after: item?.toObject() }], admin, session);
    return { created: false, item };
  }

  // Keep the last known Maghrib, used only while the Aladhan API is down.
  const active = await PrayerTimes.findOne().sort(ACTIVE_FIRST).session(session ?? null).lean<{ maghrib?: string } | null>();
  const [item] = await PrayerTimes.create([{ ...data, maghrib: active?.maghrib ?? '', addedBy: admin.id }], { session });
  await recordHistory([{ action: 'create', resource: 'prayer-times', after: item.toObject() }], admin, session);
  return { created: true, item };
}

/**
 * Edits a timetable. Giving it another date saves it under that date and
 * leaves the original in place. Returns null if there is no such timetable.
 */
export async function updatePrayerTimes(id: string, patch: Record<string, unknown>, admin: AdminActor) {
  return await withTransaction(async (session) => {
    const existing = await PrayerTimes.findById(id).session(session ?? null).lean<Record<string, unknown> | null>();
    if (!existing) return null;
    const { dateKey, fajr, zohar, asr, isha, juma, notes } = existing;
    return (await saveForDate({ dateKey, fajr, zohar, asr, isha, juma, notes, ...patch }, admin, session)).item;
  });
}
