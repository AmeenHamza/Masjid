import { toast } from 'sonner';
import { buildPeriodLabel, formatCurrency } from '@/lib/calculations';

export type RentChangeResponse = {
  recalculated?: Array<{ month: number; year: number; oldBalance: number; newBalance: number }>;
  notices?: string[];
} | null;

/** Tells the admin which later months changed because of what they just saved, deleted or restored. */
export function showRecalculatedMonths(result: RentChangeResponse) {
  const changed = result?.recalculated ?? [];
  if (changed.length > 0) {
    toast.info(`Balance updated for ${changed.length} later month(s)`, {
      description: changed
        .map((entry) => `${buildPeriodLabel(entry.month, entry.year)}: ${formatCurrency(entry.oldBalance)} → ${formatCurrency(entry.newBalance)}`)
        .join('\n'),
      descriptionClassName: 'whitespace-pre-line',
      duration: 15000
    });
  }
  result?.notices?.forEach((notice) => toast.warning(notice, { duration: 15000 }));
}
