import { getShopKey } from '../../src/lib/calculations';
import type { Copy, Records, StoredRecord } from './open-copy';

/** Fields the site stores only once. Both versions ask the database for these rules; it refuses while there are duplicates. */
const UNIQUE = [['admins', 'adminusers', 'email'], ['roles', 'customroles', 'name'], ['timetables', 'prayertimes', 'dateKey'], ['shops', 'shoprecords', 'serialNumber']] as const;

function findRepeated(rows: StoredRecord[], keyOf: (row: StoredRecord) => string | undefined) {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const key = keyOf(row);
    if (key !== undefined) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts].filter(([, count]) => count > 1);
}

/** Things in the records that a person should look at before going live. Never prints an email address. */
export async function findProblems(copy: Pick<Copy, 'readUniqueFields'>, records: Records): Promise<string[]> {
  const problems: string[] = [];

  for (const [key, collection, field] of UNIQUE) {
    const repeated = findRepeated(records[key], (row) => (row[field] === undefined ? undefined : String(row[field])));
    if (repeated.length) problems.push(`${collection}: ${repeated.length} value(s) of "${field}" are stored more than once${key === 'admins' ? '' : ` (${repeated.map(([value, count]) => `${value}: ${count} times`).join(', ')})`}. The rule against duplicates cannot be made.`);
    else if (records[key].length && !(await copy.readUniqueFields(collection)).includes(field)) problems.push(`${collection}: the rule against duplicates of "${field}" does not exist yet. There are no duplicates, so the site will make it.`);
  }

  const shops = records.shops.filter((row) => !row.deletedAt);
  for (const [entry, count] of findRepeated(shops, (row) => `${getShopKey(row).toLowerCase()} ${row.month}/${row.year}`)) {
    problems.push(`Shop records: ${count} entries for the same shop, tenant and month: ${entry}. Only one of them decides the balance.`);
  }
  const spellings = new Map<string, Set<string>>();
  for (const row of shops) spellings.set(getShopKey(row).toLowerCase(), (spellings.get(getShopKey(row).toLowerCase()) ?? new Set()).add(getShopKey(row)));
  for (const names of spellings.values()) if (names.size > 1) problems.push(`Shop records: one shop is written in ${names.size} ways and counts as ${names.size} shops in the totals: ${[...names].join(' / ')}`);

  const [byDate] = [...records.timetables].sort((a, b) => String(b.dateKey).localeCompare(String(a.dateKey)));
  const [bySave] = records.timetables.filter((row) => !row.deletedAt).sort((a, b) => Number(b.updatedAt ?? 0) - Number(a.updatedAt ?? 0));
  if (byDate !== bySave) problems.push(`Prayer times: ${records.timetables.length} timetables. The old site shows the one with the latest date (${byDate?.dateKey}), the new one the one saved last (${bySave?.dateKey ?? 'none'}).`);

  const slides = records.slides.filter((row) => row.active !== false && !row.deletedAt).length;
  if (slides) problems.push(`Hero Slides: ${slides} are switched on. The old Home page never showed them, the new one does. Look at them before going live.`);

  for (const key of ['shops', 'donations', 'otherIncome', 'expenses'] as const) {
    const damaged = records[key].filter((row) => typeof row.month !== 'number' || typeof row.year !== 'number' || row.month < 1 || row.month > 12).length;
    if (damaged) problems.push(`${key}: ${damaged} records have no usable month or year.`);
  }
  return problems;
}
