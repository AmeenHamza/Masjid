import { requirePermission } from '@/features/auth/server/authorize';
import { getDonationRecords, getIncomeRecords, getShopRecords } from '@/features/public-site/server/public-data';
import { apiError, handleErrors, json } from '@/lib/api';
import { getIncome, parseMonthParam, parseYearParam } from '@/lib/calculations';

export const dynamic = 'force-dynamic';

/** Total income with its parts, for the report. It tells the sums of three sections, so all three must be allowed. */
export const GET = handleErrors(async (request: Request) => {
  for (const section of ['income-records', 'donations', 'shop-records'] as const) await requirePermission(section, 'view');
  const query = new URL(request.url).searchParams;
  const period = { month: parseMonthParam(query.get('month') ?? undefined, 0), year: parseYearParam(query.get('year') ?? undefined, 0) };
  const [donations, shopRecords, otherIncome] = await Promise.all([getDonationRecords(), getShopRecords(), getIncomeRecords()]);
  if (!donations || !shopRecords || !otherIncome) return apiError('The figures cannot be read right now.', 503);
  return json({ ok: true, income: getIncome(period, { donations, shopRecords, otherIncome }) });
});
