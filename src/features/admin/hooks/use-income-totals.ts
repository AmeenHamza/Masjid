import { useSession } from '@/features/auth/components/session-context';
import { can } from '@/features/auth/permissions';
import type { AdminRecord } from '@/features/admin/record';
import { buildIncomeTotals } from '@/features/finance/income-totals';
import { sumAmounts, type Income, type Period } from '@/lib/calculations';

/** The totals of the income report. Without access to donations and shops, only the listed records are added up. */
export function useIncomeTotals(listed: AdminRecord[], { month, year }: Period) {
  const session = useSession();
  return async () => {
    if (!can(session, 'donations', 'view') || !can(session, 'shop-records', 'view')) return buildIncomeTotals(sumAmounts(listed), { month, year }, null);
    const response = await fetch(`/api/admin/income?month=${month}&year=${year}`);
    // A report without its totals would look complete, so there is none.
    if (!response.ok) throw new Error(`Income: ${response.status}`);
    const { income } = (await response.json()) as { income: Income };
    return buildIncomeTotals(sumAmounts(listed), { month, year }, income);
  };
}
