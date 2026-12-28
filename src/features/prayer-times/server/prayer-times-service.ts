import 'server-only';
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
export async function savePrayerTimes(data: Record<string, unknown>, adminId: string) {
  const existing = await PrayerTimes.findOne({ dateKey: data.dateKey }).lean<{ _id: unknown } | null>();
  if (existing) {
    return { created: false, item: await PrayerTimes.findByIdAndUpdate(existing._id, { ...data, addedBy: adminId }, { new: true }) };
  }

  // Keep the last known Maghrib, used only while the Aladhan API is down.
  const active = await PrayerTimes.findOne().sort(ACTIVE_FIRST).lean<{ maghrib?: string } | null>();
  return { created: true, item: await PrayerTimes.create({ ...data, maghrib: active?.maghrib ?? '', addedBy: adminId }) };
}

/**
 * Edits a timetable. Giving it another date saves it under that date and
 * leaves the original in place. Returns null if there is no such timetable.
 */
export async function updatePrayerTimes(id: string, patch: Record<string, unknown>, adminId: string) {
  const existing = await PrayerTimes.findById(id).lean<Record<string, unknown> | null>();
  if (!existing) return null;

  if (patch.dateKey && patch.dateKey !== existing.dateKey) {
    const { fajr, zohar, asr, isha, juma, notes } = existing;
    return (await savePrayerTimes({ fajr, zohar, asr, isha, juma, notes, ...patch }, adminId)).item;
  }
  return await PrayerTimes.findByIdAndUpdate(id, { ...patch, addedBy: adminId }, { new: true });
}
