'use client';

import { useTranslations } from 'next-intl';
import { Loading, Notice } from '@/components/ui/feedback';
import type { LoadStatus } from '@/features/admin/hooks/use-data';

/** What stands in place of the records until they are there. */
export function LoadState({ status }: { status: LoadStatus }) {
  const t = useTranslations('admin');
  const unavailable = useTranslations('unavailable');
  if (status === 'loading') return <Loading>{t('loadingRecords')}</Loading>;
  return status === 'failed' ? <Notice tone="danger">{unavailable('records')}</Notice> : null;
}
