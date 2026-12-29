import 'server-only';
import type { ClientSession } from 'mongoose';
import { recordHistory, type AdminActor } from '@/features/history/server/audit';
import type { MaghribRule } from '@/features/site-options/options';
import { getTodayKey } from '@/lib/calculations';
import { withTransaction } from '@/server/db/connect';
import { PrayerTimes } from '@/features/prayer-times/models/PrayerTimes';
import { isNearSunset } from '@/features/prayer-times/maghrib';
import { minutesToCanonical24, parsePrayerTimeToMinutes } from '@/features/prayer-times/prayer-activity';

export const MAGHRIB_FAR_FROM_SUNSET = 'Maghrib must be within an hour of sunset.';
const REQUIRED = ['fajr', 'zohar', 'asr', 'isha'] as const;

/**
 * Converts the submitted times to 24-hour form in place. Maghrib is dropped
 * while it follows the sun: only in manual mode does it belong to the admin.
 * With `partial`, only the times that were sent are checked.
 */
export function normalizePrayerTimes(body: Record<string, unknown>, rule: MaghribRule, { partial = false } = {}) {
  const isManual = rule.mode === 'manual';
  if (!isManual) delete body.maghrib;

  for (const key of [...REQUIRED, ...(isManual ? ['maghrib'] as const : []), 'juma'] as const) {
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
    if (key === 'maghrib' && !isNearSunset(body[key] as string, getTodayKey(), rule)) return { ok: false as const, message: MAGHRIB_FAR_FROM_SUNSET };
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

  // Keeps the last Maghrib that was set by hand, for when a super admin switches back to manual.
  const active = await PrayerTimes.findOne().sort(ACTIVE_FIRST).session(session ?? null).lean<{ maghrib?: string } | null>();
  const [item] = await PrayerTimes.create([{ maghrib: active?.maghrib ?? '', ...data, addedBy: admin.id }], { session });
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
    const { dateKey, fajr, zohar, asr, maghrib, isha, juma, notes } = existing;
    return (await saveForDate({ dateKey, fajr, zohar, asr, ...(maghrib ? { maghrib } : {}), isha, juma, notes, ...patch }, admin, session)).item;
  });
}

/** Sets Maghrib by hand in the timetable that is shown. Returns false while there is none. */
export async function setManualMaghrib(time: string, admin: AdminActor, session?: ClientSession) {
  const active = await PrayerTimes.findOne().sort(ACTIVE_FIRST).session(session ?? null).lean<Record<string, unknown> | null>();
  if (!active) return false;
  const item = await PrayerTimes.findByIdAndUpdate(active._id, { $set: { maghrib: time, addedBy: admin.id } }, { new: true, session });
  await recordHistory([{ action: 'update', resource: 'prayer-times', before: active, after: item?.toObject() }], admin, session);
  return true;
}
