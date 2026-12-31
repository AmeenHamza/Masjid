import 'server-only';
import mongoose, { type ClientSession, type Model } from 'mongoose';
import { resourceMap, type ResourceKey } from '@/features/admin/server/resource-map';
import { describeRecord, recordHistory, RETIRED_FIELDS, type AdminActor } from '@/features/history/server/audit';
import { AuditLog } from '@/features/history/models/AuditLog';
import { carryAfterDeletion, carryAfterRestore, planRentDeletion } from '@/features/shops/server/rent-service';
import { getRecordMedia, type Media } from '@/features/media/record-media';
import { withTransaction } from '@/server/db/connect';
import { RequestError } from '@/server/request-error';

type StoredRecord = Record<string, unknown> & { _id: mongoose.Types.ObjectId };

const modelOf = (resource: ResourceKey) => resourceMap[resource].model as unknown as Model<Record<string, unknown>>;

export async function createRecord(resource: ResourceKey, data: Record<string, unknown>, admin: AdminActor) {
  return await withTransaction(async (session) => {
    const [item] = await modelOf(resource).create([{ ...data, addedBy: admin.id }], { session });
    await recordHistory([{ action: 'create', resource, after: item.toObject() }], admin, session);
    return item;
  });
}

/** Returns null if there is no such record, or it is deleted. */
export async function updateRecord(resource: ResourceKey, id: string, patch: Record<string, unknown>, admin: AdminActor) {
  return await withTransaction(async (session) => {
    const before = await modelOf(resource).findById(id).session(session ?? null).lean<StoredRecord | null>();
    if (!before) return null;
    const item = await modelOf(resource).findByIdAndUpdate(id, { ...patch, addedBy: admin.id }, { new: true, session });
    await recordHistory([{ action: 'update', resource, before, after: item?.toObject() }], admin, session);
    return item;
  });
}

const NO_BALANCE_CHANGES = { recalculated: [], notices: [] };

/**
 * Hides a record everywhere without removing it. `wholeAccount` also covers
 * every month of the same shop and tenant, or every day of the same staff member.
 *
 * Deleting and restoring leave updatedAt alone: the newest one decides which
 * prayer timetable the site shows.
 */
export async function deleteRecords(resource: ResourceKey, id: string, wholeAccount: boolean, admin: AdminActor) {
  if (resource === 'settings') throw new RequestError('Settings can be edited but not deleted.');

  return await withTransaction(async (session) => {
    const record = await modelOf(resource).findById(id).session(session ?? null).lean<StoredRecord | null>();
    if (!record) throw new RequestError('Record not found', 404);

    const rent = resource === 'shop-records' ? await planRentDeletion(record, wholeAccount, session) : null;
    const targets = (rent?.targets ?? await findStaffDays(resource, record, wholeAccount, session)) as StoredRecord[];
    const mark = { deletedAt: new Date(), deletedBy: admin.email, deleteGroup: new mongoose.Types.ObjectId().toString() };

    await modelOf(resource).bulkWrite(
      targets.map((target) => ({
        updateOne: {
          filter: { _id: target._id },
          update: { $set: rent ? { ...mark, deletedOpeningBalance: rent.openings.get(String(target._id)) ?? 0 } : mark },
          timestamps: false
        }
      })),
      { session }
    );
    await recordHistory(targets.map((target) => ({ action: 'delete' as const, resource, before: target })), admin, session);
    const balances = rent ? await carryAfterDeletion(rent, admin, session) : NO_BALANCE_CHANGES;
    return { deleted: targets.length, ...balances };
  });
}

async function findStaffDays(resource: ResourceKey, record: StoredRecord, wholeAccount: boolean, session?: ClientSession) {
  if (resource !== 'staff-records' || !wholeAccount) return [record];
  return await modelOf(resource).find({ staffName: record.staffName, role: record.role }).session(session ?? null).lean<StoredRecord[]>();
}

/** Brings back everything that was deleted together. */
export async function restoreRecords(resource: ResourceKey, group: string, admin: AdminActor) {
  return await withTransaction(async (session) => {
    const records = await modelOf(resource)
      .find({ deleteGroup: group, deletedAt: { $ne: null } })
      .setOptions({ withDeleted: true })
      .session(session ?? null)
      .lean<StoredRecord[]>();
    if (records.length === 0) throw new RequestError('Nothing to restore. It may already have been restored.', 404);

    if (resource === 'staff-records') await assertStaffDaysFree(records, session);
    const balances = resource === 'shop-records' ? await carryAfterRestore(records, admin, session) : NO_BALANCE_CHANGES;

    await modelOf(resource).updateMany(
      { _id: { $in: records.map((record) => record._id) } },
      { $unset: { deletedAt: 1, deletedBy: 1, deleteGroup: 1, deletedOpeningBalance: 1 } },
      { timestamps: false, session }
    ).setOptions({ withDeleted: true });
    await recordHistory(records.map((record) => ({ action: 'restore' as const, resource, before: record })), admin, session);
    return { restored: records.length, ...balances };
  });
}

/** Each person has one entry per day. */
async function assertStaffDaysFree(records: StoredRecord[], session?: ClientSession) {
  const { staffName, role } = records[0];
  const taken = await modelOf('staff-records')
    .findOne({ staffName, role, dateKey: { $in: records.map((record) => record.dateKey) } })
    .session(session ?? null)
    .lean<StoredRecord | null>();
  if (taken) throw new RequestError(`${describeRecord(taken)} already has a new entry. Delete that one first to restore the old one.`, 409);
}

export type DeletedGroup = { resource: ResourceKey; group: string; label: string; media: Media | null; count: number; deletedAt: string; deletedBy: string };

export async function listDeleted(sections: ResourceKey[]): Promise<DeletedGroup[]> {
  const lists = await Promise.all(sections.map(async (resource) => {
    const records = await modelOf(resource)
      .find({ deletedAt: { $ne: null } })
      .setOptions({ withDeleted: true })
      .select('-rentHistory')
      .lean<StoredRecord[]>();

    const groups = new Map<string, StoredRecord[]>();
    for (const record of records) {
      const group = String(record.deleteGroup);
      groups.set(group, [...(groups.get(group) ?? []), record]);
    }
    return Array.from(groups, ([group, members]) => ({
      resource,
      group,
      // Several months of one shop share a name but not a month.
      label: describeRecord(members.length > 1 ? { ...members[0], month: undefined, year: undefined, dateKey: undefined } : members[0]),
      media: getRecordMedia(members[0]),
      count: members.length,
      deletedAt: (members[0].deletedAt as Date).toISOString(),
      deletedBy: String(members[0].deletedBy ?? '')
    }));
  }));
  return lists.flat().sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
}

const HISTORY_PAGE_SIZE = 50;

/** Without `sections`, everything, including changes to users and to what visitors can see. */
export async function listHistory({ page, resource, sections }: { page: number; resource?: string; sections?: string[] }) {
  const filter = resource
    ? { resource: !sections || sections.includes(resource) ? resource : { $in: [] } }
    : sections ? { resource: { $in: sections } } : {};
  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ at: -1, _id: -1 }).skip((page - 1) * HISTORY_PAGE_SIZE).limit(HISTORY_PAGE_SIZE).lean(),
    AuditLog.countDocuments(filter)
  ]);
  // Older entries still hold the retired fields. They stay stored and are only left out here.
  const shown = items.map((item) => ({ ...item, changes: item.changes.filter(({ field }: { field: string }) => !RETIRED_FIELDS.includes(field)) }));
  return { items: shown, total, pages: Math.max(1, Math.ceil(total / HISTORY_PAGE_SIZE)) };
}
