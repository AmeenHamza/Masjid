/**
 * Lists shop balances that do not add up, such as months left stale when an
 * older month was corrected. Reads only. Run it on a restored copy of the live
 * data in the test database: npm run check:shop-balances
 */
import { connectToDatabase } from '../src/server/db/connect';
import { ShopRecord } from '../src/features/shops/models/ShopRecord';
import { buildPeriodLabel, findLedgerProblems, formatCurrency, getShopKey, type RentMonth } from '../src/lib/calculations';

async function main() {
  await connectToDatabase();
  const records = await ShopRecord.find().sort({ year: 1, month: 1, createdAt: 1 }).lean<Array<Record<string, unknown>>>();

  const accounts = new Map<string, RentMonth[]>();
  for (const record of records) {
    const key = getShopKey(record).toLowerCase();
    const month: RentMonth = {
      id: String(record._id),
      month: Number(record.month),
      year: Number(record.year),
      monthlyRent: Number(record.monthlyRent ?? 0),
      paymentAmount: Number(record.paymentAmount ?? 0),
      debtAmount: Number(record.debtAmount ?? 0),
      previousBalance: record.previousBalance == null ? undefined : Number(record.previousBalance),
      previousCredit: Number(record.previousCredit ?? 0),
      creditAmount: Number(record.creditAmount ?? 0)
    };
    accounts.set(key, [...(accounts.get(key) ?? []), month]);
  }

  let total = 0;
  for (const [shop, months] of accounts) {
    for (const problem of findLedgerProblems(months)) {
      total += 1;
      const what = { balance: 'balance', 'carry-forward': 'balance brought forward', credit: 'credit' }[problem.kind];
      console.log(`${shop} | ${buildPeriodLabel(problem.month, problem.year)} | ${what} is ${formatCurrency(problem.stored)}, expected ${formatCurrency(problem.expected)}`);
    }
  }
  console.log(`\nChecked ${records.length} records for ${accounts.size} shops: ${total} to look at. Nothing was changed.`);
}

main().then(() => process.exit(0), (error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
