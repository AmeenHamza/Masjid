import { toast } from 'sonner';
import type { useTranslations } from 'next-intl';
import type { Locale } from '@/i18n/config';
import { formatCurrency, formatPeriod } from '@/lib/calculations';

export type RentChangeResponse = {
  recalculated?: Array<{ month: number; year: number; oldBalance: number; newBalance: number }>;
  notices?: string[];
} | null;

/** Tells the admin which later months changed because of what they just saved, deleted or restored. */
export function showRecalculatedMonths(result: RentChangeResponse, t: ReturnType<typeof useTranslations<'toast'>>, locale: Locale) {
  const changed = result?.recalculated ?? [];
  const amount = (balance: number) => (balance < 0 ? t('credit', { amount: formatCurrency(-balance, 'PKR', locale) }) : formatCurrency(balance, 'PKR', locale));
  if (changed.length > 0) {
    toast.info(t('recalculated', { count: changed.length }), {
      description: changed
        .map((entry) => t('balanceChange', { period: formatPeriod(entry, locale), before: amount(entry.oldBalance), after: amount(entry.newBalance) }))
        .join('\n'),
      descriptionClassName: 'whitespace-pre-line',
      duration: 15000
    });
  }
  result?.notices?.forEach((notice) => toast.warning(notice, { duration: 15000 }));
}
