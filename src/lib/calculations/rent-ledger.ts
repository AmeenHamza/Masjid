import { getPeriodRank } from './dates';
import { toAmount } from './money';

export type RentStatus = 'Clear' | 'Partial' | 'Due';

/** The parts of a shop record that decide its balance. */
export type RentMonth = {
  id: string;
  month: number;
  year: number;
  monthlyRent: number;
  paymentAmount: number;
  debtAmount: number;
  /** Undefined on old records saved before this field existed. */
  previousBalance?: number;
  /** Paid in advance and brought into this month. Undefined on records saved before credit existed. */
  previousCredit?: number;
  /** Paid in advance, left after this month. Undefined as above, even when that month was overpaid. */
  creditAmount?: number;
};

type Balance = { debtAmount?: unknown; creditAmount?: unknown };

/** What a month leaves for the next one: above zero is owed, below zero is credit. */
export const getClosingBalance = (record?: Balance) => toAmount(record?.debtAmount) - toAmount(record?.creditAmount);

/** Splits such a balance into the two amounts that are stored. */
export const splitBalance = (balance: number) => ({ previousBalance: Math.max(0, balance), previousCredit: Math.max(0, -balance) });

/**
 * What was owed before plus the rent, minus the credit and what was paid now.
 * What is left over is credit for the next month; debt and credit are never both above zero.
 */
export function calculateRentMonth(input: { previousBalance: unknown; previousCredit?: unknown; monthlyRent: unknown; paymentAmount: unknown }) {
  const previousBalance = Math.max(0, toAmount(input.previousBalance));
  const previousCredit = Math.max(0, toAmount(input.previousCredit));
  const paymentAmount = Math.max(0, toAmount(input.paymentAmount));
  const beforePayment = previousBalance + toAmount(input.monthlyRent) - previousCredit;
  const debtAmount = Math.max(0, beforePayment - paymentAmount);
  const creditAmount = Math.max(0, paymentAmount - beforePayment);
  const paymentStatus: RentStatus = debtAmount === 0 ? 'Clear' : paymentAmount + previousCredit > 0 ? 'Partial' : 'Due';
  return { previousBalance, previousCredit, due: Math.max(0, beforePayment), debtAmount, creditAmount, paymentStatus };
}

/** Oldest first. Records of the same month keep the order they came in. */
export function sortRentMonths<T extends { month?: unknown; year?: unknown }>(records: readonly T[]): T[] {
  return [...records].sort((a, b) => getPeriodRank(a) - getPeriodRank(b));
}

export type RecalculatedMonth = RentMonth & {
  previousBalance: number;
  previousCredit: number;
  creditAmount: number;
  paymentStatus: RentStatus;
  oldClosing: number;
};

/** The balance each month was opened with: that of the month before it, or 0 for the first. Below zero is credit. */
export function getOpeningBalances(records: readonly RentMonth[]): Map<string, number> {
  const openings = new Map<string, number>();
  let running = 0;
  for (const record of sortRentMonths(records)) {
    openings.set(record.id, running);
    running = getClosingBalance(record);
  }
  return openings;
}

/**
 * Carries a correction forward. `openingBefore` holds the opening balances
 * before the change; `after` is the account with months corrected, added,
 * deleted or restored. Returns the other months that must change.
 *
 * - The money recorded as received is never altered, only the balances.
 * - A month whose previous balance was typed in by hand (it does not match the
 *   month before it) is a deliberate starting point. It and the months after
 *   it are left alone and reported in `stoppedAt`.
 */
export function carryBalancesForward(openingBefore: ReadonlyMap<string, number>, after: readonly RentMonth[], changedId?: string) {
  const changes: RecalculatedMonth[] = [];
  let stoppedAt: RentMonth | null = null;
  let previous = 0;

  for (const record of sortRentMonths(after)) {
    const oldOpening = openingBefore.get(record.id);
    if (record.id === changedId || oldOpening === undefined || oldOpening === previous) {
      previous = getClosingBalance(record);
      continue;
    }

    const wasCarriedForward = record.previousBalance === undefined || record.previousBalance - toAmount(record.previousCredit) === oldOpening;
    if (!wasCarriedForward) {
      stoppedAt ??= record;
      previous = getClosingBalance(record);
      continue;
    }

    const { due: _due, ...result } = calculateRentMonth({ ...record, ...splitBalance(previous) });
    const change = { ...record, ...result, oldClosing: getClosingBalance(record) };
    changes.push(change);
    previous = getClosingBalance(change);
  }

  return { changes, stoppedAt };
}

/** The balance carried into a month: that of the newest earlier month, or 0 if there is none. Below zero is credit. */
export function getOpeningBalance(records: readonly (Balance & { month?: unknown; year?: unknown })[], period: { month: number; year: number }): number {
  const earlier = sortRentMonths(records).filter((record) => getPeriodRank(record) < getPeriodRank(period));
  return getClosingBalance(earlier[earlier.length - 1]);
}

export type LedgerProblem = { id: string; month: number; year: number; kind: 'balance' | 'carry-forward' | 'credit'; stored: number; expected: number };

/** Read-only check of one shop's account, for finding balances left stale by the old behaviour. */
export function findLedgerProblems(records: readonly RentMonth[]): LedgerProblem[] {
  const problems: LedgerProblem[] = [];
  let previous: RentMonth | null = null;
  for (const record of sortRentMonths(records)) {
    const { id, month, year } = record;
    const brought = previous ? getClosingBalance(previous) : 0;
    const opening = record.previousBalance === undefined ? brought : record.previousBalance - toAmount(record.previousCredit);
    if (previous && opening !== brought) {
      problems.push({ id, month, year, kind: 'carry-forward', stored: opening, expected: brought });
    }
    const { debtAmount, creditAmount } = calculateRentMonth({ ...record, ...splitBalance(opening) });
    if (debtAmount !== record.debtAmount) {
      problems.push({ id, month, year, kind: 'balance', stored: record.debtAmount, expected: debtAmount });
    }
    // Overpaid before credit existed: the extra was not carried. Saving the month again carries it.
    if (creditAmount !== toAmount(record.creditAmount)) {
      problems.push({ id, month, year, kind: 'credit', stored: toAmount(record.creditAmount), expected: creditAmount });
    }
    previous = record;
  }
  return problems;
}
