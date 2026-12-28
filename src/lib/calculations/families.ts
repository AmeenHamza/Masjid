import { toAmount } from './money';

type FamilyEntry = { familyName?: unknown; membersCount?: unknown; year?: unknown };

/** Each family once, however many years or payments it has. Its members are those of its newest year. */
export function countFamilies(records: readonly FamilyEntry[]): { families: number; members: number } {
  const newest = new Map<string, { year: number; members: number }>();
  for (const record of records) {
    const name = String(record.familyName ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
    const year = Number(record.year) || 0;
    const members = toAmount(record.membersCount);
    const known = newest.get(name);
    if (!known || year > known.year) newest.set(name, { year, members });
    else if (year === known.year) known.members = Math.max(known.members, members);
  }
  return { families: newest.size, members: Array.from(newest.values()).reduce((sum, family) => sum + family.members, 0) };
}
