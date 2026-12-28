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
};

/** Balance after a month: what was owed before, plus the rent, minus what was paid. Never below zero. */
export function calculateRentMonth(input: { previousBalance: unknown; monthlyRent: unknown; paymentAmount: unknown }) {
  const previousBalance = Math.max(0, toAmount(input.previousBalance));
  const monthlyRent = toAmount(input.monthlyRent);
  const paymentAmount = Math.max(0, toAmount(input.paymentAmount));
  const due = previousBalance + monthlyRent;
  const debtAmount = Math.max(0, due - paymentAmount);
  const paymentStatus: RentStatus = debtAmount === 0 ? 'Clear' : paymentAmount > 0 ? 'Partial' : 'Due';
  return { previousBalance, due, debtAmount, paymentStatus, overpaid: Math.max(0, paymentAmount - due) };
}

/** Oldest first. Records of the same month keep the order they came in. */
export function sortRentMonths<T extends { month?: unknown; year?: unknown }>(records: readonly T[]): T[] {
  return [...records].sort((a, b) => getPeriodRank(a) - getPeriodRank(b));
}

export type RecalculatedMonth = RentMonth & {
  previousBalance: number;
  paymentStatus: RentStatus;
  overpaid: number;
  oldDebtAmount: number;
};

/** The balance each month was opened with: that of the month before it, or 0 for the first. */
export function getOpeningBalances(records: readonly RentMonth[]): Map<string, number> {
  const openings = new Map<string, number>();
  let running = 0;
  for (const record of sortRentMonths(records)) {
    openings.set(record.id, running);
    running = record.debtAmount;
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
  let previousDebt = 0;

  for (const record of sortRentMonths(after)) {
    const oldOpening = openingBefore.get(record.id);
    if (record.id === changedId || oldOpening === undefined || oldOpening === previousDebt) {
      previousDebt = record.debtAmount;
      continue;
    }

    const wasCarriedForward = record.previousBalance === undefined || record.previousBalance === oldOpening;
    if (!wasCarriedForward) {
      stoppedAt ??= record;
      previousDebt = record.debtAmount;
      continue;
    }

    const result = calculateRentMonth({ ...record, previousBalance: previousDebt });
    changes.push({
      ...record,
      previousBalance: result.previousBalance,
      debtAmount: result.debtAmount,
      paymentStatus: result.paymentStatus,
      overpaid: result.overpaid,
      oldDebtAmount: record.debtAmount
    });
    previousDebt = result.debtAmount;
  }

  return { changes, stoppedAt };
}

/** The balance carried into a month: that of the newest earlier month, or 0 if there is none. */
export function getOpeningBalance(records: readonly { month?: unknown; year?: unknown; debtAmount?: unknown }[], period: { month: number; year: number }): number {
  const earlier = sortRentMonths(records).filter((record) => getPeriodRank(record) < getPeriodRank(period));
  return toAmount(earlier[earlier.length - 1]?.debtAmount);
}

export type LedgerProblem = { id: string; month: number; year: number; kind: 'balance' | 'carry-forward'; stored: number; expected: number };

/** Read-only check of one shop's account, for finding balances left stale by the old behaviour. */
export function findLedgerProblems(records: readonly RentMonth[]): LedgerProblem[] {
  const problems: LedgerProblem[] = [];
  let previous: RentMonth | null = null;
  for (const record of sortRentMonths(records)) {
    const { id, month, year } = record;
    const opening = record.previousBalance ?? previous?.debtAmount ?? 0;
    if (previous && opening !== previous.debtAmount) {
      problems.push({ id, month, year, kind: 'carry-forward', stored: opening, expected: previous.debtAmount });
    }
    const { debtAmount } = calculateRentMonth({ ...record, previousBalance: opening });
    if (debtAmount !== record.debtAmount) {
      problems.push({ id, month, year, kind: 'balance', stored: record.debtAmount, expected: debtAmount });
    }
    previous = record;
  }
  return problems;
}
