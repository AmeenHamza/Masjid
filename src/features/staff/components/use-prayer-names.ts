import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { PRAYER_ORDER, type PrayerKey } from '@/features/staff/attendance';

export function usePrayerNames() {
  const t = useTranslations('prayers');
  return useMemo(() => Object.fromEntries(PRAYER_ORDER.map((prayer) => [prayer, t(prayer)])) as Record<PrayerKey, string>, [t]);
}
