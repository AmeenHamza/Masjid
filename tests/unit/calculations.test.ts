import { describe, expect, it } from 'vitest';
import {
  buildPeriodLabel,
  calculateRentMonth,
  carryBalancesForward,
  getOpeningBalances,
  findLedgerProblems,
  formatCurrency,
  formatDate,
  formatReportDate,
  getBalanceLevel,
  getCurrentPeriod,
  getMonthlyIncome,
  getNextPeriod,
  getOpeningBalance,
  getPeriodOf,
  getPreviousPeriod,
  getShopRentPeriod,
  getTodayKey,
  getYearlyIncome,
  parseMonthParam,
  parseYearParam,
  sumAmounts,
  sumLatestBalances,
  toDateKey,
  type RentMonth
} from '@/lib/calculations';

describe('dates follow the clock in Karachi', () => {
  it('runs with the server clock in UTC, like the hosting', () => {
    expect(new Date('2026-07-31T20:00:00Z').getHours()).toBe(20);
  });

  it('is already the next day and month in Karachi from 19:00 UTC', () => {
    const before = new Date('2026-07-31T18:59:59Z');
    const after = new Date('2026-07-31T19:00:00Z');
    expect([getTodayKey(before), getTodayKey(after)]).toEqual(['2026-07-31', '2026-08-01']);
    expect([getCurrentPeriod(before), getCurrentPeriod(after)]).toEqual([{ month: 7, year: 2026 }, { month: 8, year: 2026 }]);
  });

  it('starts the new year at midnight in Karachi', () => {
    const newYear = new Date('2026-12-31T19:00:00Z');
    expect(getCurrentPeriod(newYear)).toEqual({ month: 1, year: 2027 });
    expect(getShopRentPeriod(getCurrentPeriod(newYear))).toEqual({ month: 12, year: 2026 });
  });

  it('reads dates and timestamps as Karachi calendar days', () => {
    expect(toDateKey('2026-08-05')).toBe('2026-08-05');
    expect(toDateKey('2026-08-05T00:00:00.000Z')).toBe('2026-08-05');
    expect(toDateKey(new Date('2026-08-05T20:00:00Z'))).toBe('2026-08-06');
    expect([toDateKey(''), toDateKey(null), toDateKey('soon')]).toEqual([null, null, null]);
    expect(getPeriodOf('2026-08-01')).toEqual({ month: 8, year: 2026 });
  });

  it('steps months across years', () => {
    expect(getPreviousPeriod({ month: 1, year: 2026 })).toEqual({ month: 12, year: 2025 });
    expect(getNextPeriod({ month: 12, year: 2025 })).toEqual({ month: 1, year: 2026 });
  });

  it('formats dates and periods', () => {
    expect(formatDate('2026-08-05')).toBe('05 Aug 2026');
    expect(formatDate(undefined)).toBe('-');
    expect(formatDate('soon')).toBe('soon');
    expect(formatReportDate('1970-01-01')).toBe('00-00-0000');
    expect(formatReportDate('2026-08-05')).toBe('05 Aug 2026');
    expect([buildPeriodLabel(8, 2026), buildPeriodLabel(0, 2026), buildPeriodLabel(8, 0), buildPeriodLabel(0, 0)])
      .toEqual(['August 2026', 'Year 2026', 'August', 'All Records']);
  });

  it('reads page filters: missing is the default, 0 is "all"', () => {
    expect([parseMonthParam(undefined, 8), parseMonthParam('0', 8), parseMonthParam('13', 8), parseMonthParam('3', 8)]).toEqual([8, 0, 8, 3]);
    expect([parseYearParam(undefined, 2026), parseYearParam('0', 2026), parseYearParam('25', 2026), parseYearParam('x', 2026)]).toEqual([2026, 0, 2025, 2026]);
  });
});

describe('money', () => {
  it('adds amounts, ignoring damaged ones', () => {
    expect(sumAmounts([{ amount: 100 }, { amount: '50' }, { amount: null }, {}, { amount: 'x' }])).toBe(150);
  });

  it('formats rupees', () => {
    expect(formatCurrency(65000)).toBe('Rs 65,000');
    expect(formatCurrency(65000, 'PKR', 'ur')).toContain('روپے');
  });
});

describe('income', () => {
  const donations = [
    { month: 1, year: 2026, amount: 100 },
    { month: 8, year: 2026, amount: 1000 },
    { month: 12, year: 2026, amount: 7 },
    { month: 8, year: 2025, amount: 9999 }
  ];
  const shops = [
    { month: 12, year: 2025, paymentAmount: 500 },
    { month: 7, year: 2026, paymentAmount: 4000 },
    { month: 7, year: 2026, paymentAmount: 2000 },
    { month: 12, year: 2026, paymentAmount: 8888 }
  ];

  it('is the donations of the month plus the rent of the month before', () => {
    expect(getMonthlyIncome({ month: 8, year: 2026 }, donations, shops))
      .toEqual({ shopPeriod: { month: 7, year: 2026 }, donationsReceived: 1000, shopReceived: 6000, total: 7000 });
    expect(getMonthlyIncome({ month: 1, year: 2026 }, donations, shops).total).toBe(600);
  });

  it('gives a yearly figure that is the twelve months added up', () => {
    const months = Array.from({ length: 12 }, (_, index) => getMonthlyIncome({ month: index + 1, year: 2026 }, donations, shops).total);
    expect(getYearlyIncome(2026, donations, shops)).toBe(months.reduce((sum, value) => sum + value, 0));
    expect(getYearlyIncome(2026, donations, shops)).toBe(7607);
  });
});

describe('shop balances', () => {
  it('counts only the newest month of each shop and tenant', () => {
    expect(sumLatestBalances([
      { shopName: 'A', ownerName: 'X', month: 12, year: 2025, debtAmount: 100 },
      { shopName: 'A ', ownerName: 'X', month: 1, year: 2026, debtAmount: 300 },
      { shopName: 'A', ownerName: 'Y', month: 1, year: 2026, debtAmount: 50 },
      { month: 1, year: 2026, debtAmount: 777 }
    ])).toBe(350);
  });

  it('colours a balance by how many months are owed', () => {
    expect([getBalanceLevel(0, 5000), getBalanceLevel(5000, 5000), getBalanceLevel(5001, 5000), getBalanceLevel(10, 0)])
      .toEqual(['green', 'amber', 'red', 'amber']);
  });
});

function month(id: string, number: number, values: Partial<RentMonth>): RentMonth {
  return { id, month: number, year: 2026, monthlyRent: 5000, paymentAmount: 0, debtAmount: 0, ...values };
}

describe('rent ledger', () => {
  it('works out a month', () => {
    expect(calculateRentMonth({ previousBalance: 2000, monthlyRent: 5000, paymentAmount: 3000 })).toMatchObject({ debtAmount: 4000, paymentStatus: 'Partial', creditAmount: 0 });
    expect(calculateRentMonth({ previousBalance: 0, monthlyRent: 5000, paymentAmount: 5000 }).paymentStatus).toBe('Clear');
    expect(calculateRentMonth({ previousBalance: 0, monthlyRent: 5000, paymentAmount: 0 }).paymentStatus).toBe('Due');
    expect(calculateRentMonth({ previousBalance: 0, monthlyRent: 5000, paymentAmount: 6000 })).toMatchObject({ debtAmount: 0, creditAmount: 1000, paymentStatus: 'Clear' });
  });

  it('brings forward the newest earlier month', () => {
    const records = [{ month: 5, year: 2026, debtAmount: 50 }, { month: 12, year: 2025, debtAmount: 20 }];
    expect(getOpeningBalance(records, { month: 5, year: 2026 })).toBe(20);
    expect(getOpeningBalance(records, { month: 9, year: 2026 })).toBe(50);
    expect(getOpeningBalance(records, { month: 1, year: 2025 })).toBe(0);
  });

  const account = [
    month('may', 5, { previousBalance: 0, debtAmount: 5000 }),
    month('jun', 6, { previousBalance: 5000, debtAmount: 10000 }),
    month('jul', 7, { previousBalance: 10000, paymentAmount: 5000, debtAmount: 10000 })
  ];

  it('carries a correction through every later month', () => {
    const after = [month('may', 5, { previousBalance: 0, paymentAmount: 5000, debtAmount: 0 }), account[1], account[2]];
    const { changes, stoppedAt } = carryBalancesForward(getOpeningBalances(account), after, 'may');
    expect(changes.map(({ id, previousBalance, debtAmount, oldClosing }) => [id, previousBalance, debtAmount, oldClosing]))
      .toEqual([['jun', 0, 5000, 10000], ['jul', 5000, 5000, 10000]]);
    expect(stoppedAt).toBeNull();
  });

  it('includes a month that was added late', () => {
    const before = [account[1], account[2]].map((record) => (record.id === 'jun' ? { ...record, previousBalance: 0, debtAmount: 5000 } : { ...record, previousBalance: 5000, debtAmount: 5000 }));
    const { changes } = carryBalancesForward(getOpeningBalances(before), [account[0], ...before], 'may');
    expect(changes.map((change) => [change.id, change.debtAmount])).toEqual([['jun', 10000], ['jul', 10000]]);
  });

  it('never changes what was paid, and keeps what is now too much as credit', () => {
    const before = [month('may', 5, { previousBalance: 0, debtAmount: 5000 }), month('jun', 6, { previousBalance: 5000, paymentAmount: 10000, debtAmount: 0 })];
    const { changes } = carryBalancesForward(getOpeningBalances(before), [{ ...before[0], paymentAmount: 5000, debtAmount: 0 }, before[1]], 'may');
    expect(changes[0]).toMatchObject({ paymentAmount: 10000, debtAmount: 0, creditAmount: 5000 });
  });

  it('stops at a balance that was typed in by hand', () => {
    const before = [account[0], month('jun', 6, { previousBalance: 1234, debtAmount: 6234 }), month('jul', 7, { previousBalance: 6234, debtAmount: 11234 })];
    const { changes, stoppedAt } = carryBalancesForward(getOpeningBalances(before), [{ ...account[0], paymentAmount: 5000, debtAmount: 0 }, before[1], before[2]], 'may');
    expect(changes).toEqual([]);
    expect(stoppedAt?.id).toBe('jun');
  });

  it('handles old records without a stored previous balance', () => {
    const before = [month('may', 5, { debtAmount: 5000 }), month('jun', 6, { debtAmount: 10000 })];
    const { changes } = carryBalancesForward(getOpeningBalances(before), [{ ...before[0], paymentAmount: 5000, debtAmount: 0 }, before[1]], 'may');
    expect(changes.map((change) => [change.id, change.debtAmount])).toEqual([['jun', 5000]]);
  });

  it('finds balances left stale by the old behaviour', () => {
    expect(findLedgerProblems(account)).toEqual([]);
    expect(findLedgerProblems([{ ...account[0], paymentAmount: 5000, debtAmount: 0 }, account[1], account[2]]))
      .toEqual([{ id: 'jun', month: 6, year: 2026, kind: 'carry-forward', stored: 5000, expected: 0 }]);
    expect(findLedgerProblems([{ ...account[0], monthlyRent: 6000 }]))
      .toEqual([{ id: 'may', month: 5, year: 2026, kind: 'balance', stored: 5000, expected: 6000 }]);
  });
});
