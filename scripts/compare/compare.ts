import {
  buildPeriodLabel, countClearShops, countFamilies, getCurrentPeriod, getIncome, getNextPeriod, getPeriodRank, getPreviousPeriod, getShopBalances,
  getShopRentPeriod, isInPeriod, sumAmounts, sumBy, type Period
} from '../../src/lib/calculations';
import { oldDonations, oldFitrahPage, oldHome, oldIncomePage, oldPageRows, oldShopPage, oldShopRows, oldYear } from './old-totals';
import type { Records, StoredRecord } from './open-copy';

export type Line = {
  what: string;
  old: number;
  new: number;
  why: string;
  /** The part of the difference that has no known reason. Anything but 0 must be looked at before going live. */
  unexplained: number;
};

const withoutLimit = (row: StoredRecord[], shown: StoredRecord[]) => row.filter((record) => !shown.includes(record));

/** `reasons` are the known causes and how much each of them adds to the new figure. */
function line(what: string, oldValue: number, newValue: number, reasons: Array<[string, number]> = []): Line {
  const known = reasons.filter(([, amount]) => amount !== 0);
  // Money can have paisa, which computers do not add up exactly.
  const unexplained = Math.round((newValue - oldValue - known.reduce((sum, [, amount]) => sum + amount, 0)) * 100) / 100;
  // Not a number on either side: a damaged record.
  return { what, old: oldValue, new: newValue, why: known.map(([why, amount]) => `${why}: ${amount > 0 ? '+' : ''}${amount}`).join('; '), unexplained: Number.isFinite(unexplained) ? unexplained : NaN };
}

/** Records the new version shows; an old copy has no deleted ones. */
const notDeleted = (records: Records) => Object.fromEntries(Object.entries(records).map(([key, rows]) => [key, rows.filter((row) => !row.deletedAt)])) as Records;
const OLDER = 'records older than the newest 200, which the old pages left out';
const DELETED = 'records deleted in the new version, which the old one shows again';

export function compareHome(all: Records, now: Period = getCurrentPeriod()): Line[] {
  const records = notDeleted(all);
  const old = oldHome(all, now);
  // The same without deleted records: the rest of the difference comes from the calculation itself.
  const oldRest = oldHome(records, now);
  const income = getIncome(now, { donations: records.donations, shopRecords: records.shops, otherIncome: records.otherIncome });
  const expense = sumAmounts(records.expenses.filter((row) => isInPeriod(row, now)));
  const balance = getShopBalances(records.shops, getShopRentPeriod(now)).total;
  const fitrah = sumAmounts(records.fitrah.filter((row) => Number(row.year) === now.year));
  return [
    line('Home: total income', old.income, income.total, [['Income Records are now included', income.other], [DELETED, oldRest.income - old.income]]),
    line('Home: shop rent received', old.rent, income.shopRent, [[DELETED, oldRest.rent - old.rent]]),
    line('Home: donations', old.donations, income.donations, [[DELETED, oldRest.donations - old.donations]]),
    line('Home: expense', old.expense, expense, [[DELETED, oldRest.expense - old.expense]]),
    line('Home: owed by shops', old.shopBalance, balance, [[DELETED, oldRest.shopBalance - old.shopBalance]]),
    line('Home: fitrah and zakat', old.fitrah, fitrah, [[DELETED, oldRest.fitrah - old.fitrah]])
  ];
}

/** Every month with a donation, rent or other income, the newest first. */
function listMonths({ donations, shops, otherIncome }: Records): Period[] {
  const real = (row: Record<string, unknown>) => Number(row.month) >= 1 && Number(row.month) <= 12 && Number(row.year) >= 1900;
  const periods = [...[...donations, ...otherIncome].filter(real), ...shops.filter(real).map((row) => getNextPeriod(toPeriod(row)))].map(toPeriod);
  return [...new Map(periods.map((period) => [getPeriodRank(period), period])).values()].sort((a, b) => getPeriodRank(b) - getPeriodRank(a));
}
const toPeriod = (row: Record<string, unknown> | Period): Period => ({ month: Number(row.month), year: Number(row.year) });

export function compareIncome(all: Records): Line[] {
  const records = notDeleted(all);
  const older = { shops: withoutLimit(records.shops, oldShopRows(records.shops)), donations: withoutLimit(records.donations, oldPageRows(records.donations)) };
  return listMonths(records).map((period) => {
    const income = getIncome(period, { donations: records.donations, shopRecords: records.shops, otherIncome: records.otherIncome });
    const leftOut = getIncome(period, { donations: older.donations, shopRecords: older.shops, otherIncome: [] }).total;
    return line(`Income page: ${buildPeriodLabel(period.month, period.year)}`, oldIncomePage(records, period), income.total, [['Income Records are now included', income.other], [OLDER, leftOut]]);
  });
}

export function compareShops(all: Records): Line[] {
  const { shops } = notDeleted(all);
  const older = withoutLimit(shops, oldShopRows(shops));
  const months = listMonths({ ...notDeleted(all), donations: [], otherIncome: [] }).map(getPreviousPeriod);
  return months.flatMap((period) => {
    const label = buildPeriodLabel(period.month, period.year);
    const rows = shops.filter((row) => isInPeriod(row, period));
    const olderRows = older.filter((row) => isInPeriod(row, period));
    const old = oldShopPage({ ...all, shops }, period);
    const { total, withoutEntry } = getShopBalances(shops, period);
    const listed = getShopBalances(rows, period).total;
    const listedBefore = getShopBalances(rows.filter((row) => !olderRows.includes(row)), period).total;
    const clear = countClearShops(shops, period);
    return [
      line(`Shop page: received, ${label}`, old.received, sumBy(rows, 'paymentAmount'), [[OLDER, sumBy(olderRows, 'paymentAmount')]]),
      line(`Shop page: owed, ${label}`, old.balance, total, [
        [`also shops without an entry in that month (${withoutEntry.length} still rented)`, total - listed],
        [OLDER, listed - listedBefore]
      ]),
      line(`Shop page: clear shops, ${label}`, old.clear, clear, [['now every shop counts once, by its newest entry up to that month', clear - old.clear]])
    ];
  });
}

export function compareOthers(all: Records, { year }: Period = getCurrentPeriod()): Line[] {
  const records = notDeleted(all);
  const inYear = (rows: StoredRecord[]) => rows.filter((row) => Number(row.year) === year);
  const left = (rows: StoredRecord[], keep: (row: StoredRecord) => boolean) => sumAmounts(withoutLimit(rows, oldPageRows(rows)).filter(keep));
  const isYear = (row: StoredRecord) => Number(row.year) === year;

  const income = getIncome({ month: 0, year }, { donations: records.donations, shopRecords: records.shops, otherIncome: records.otherIncome });
  const perYear = ([['Expense page', records.expenses], ['Ramadan donations', records.ramadanDonations], ['Ramadan expenses', records.ramadanExpenses]] as const)
    .map(([name, rows]) => line(`${name}: ${year}`, oldYear(rows, year), sumAmounts(inYear(rows)), [[OLDER, left(rows, isYear)]]));
  const donations = ['friday', 'box', 'masjid', 'madrasa'].map((type) => {
    const isType = (row: StoredRecord) => String(row.type || '').toLowerCase() === type;
    return line(`Donations page: ${type}, all months`, oldDonations(records.donations, type), sumAmounts(records.donations.filter(isType)), [[OLDER, left(records.donations, isType)]]);
  });
  const fitrah = ['fitrah', 'zakat'].flatMap((type) => {
    const isType = (row: StoredRecord) => String(row.type || 'Fitrah').toLowerCase() === type;
    const old = oldFitrahPage(records.fitrah, type);
    const { families, members } = countFamilies(records.fitrah.filter(isType));
    const once = 'now every family counts once';
    return [
      line(`Fitrah page: ${type}, amount`, old.amount, sumAmounts(records.fitrah.filter(isType)), [[OLDER, left(records.fitrah, isType)]]),
      line(`Fitrah page: ${type}, families`, old.families, families, [[once, families - old.families]]),
      line(`Fitrah page: ${type}, members`, old.members, members, [[once, members - old.members]])
    ];
  });
  // The old figure of the year held nothing but the Income Records.
  return [
    line(`Income page: year ${year}`, oldYear(records.otherIncome, year), income.total, [['donations and shop rent are now included', income.donations + income.shopRent], [OLDER, left(records.otherIncome, isYear)]]),
    ...perYear, ...donations, ...fitrah
  ];
}
