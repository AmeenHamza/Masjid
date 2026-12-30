'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

type Props = { page: number; count: number; onChange: (page: number) => void };

/** Previous and next, below a long list. */
export function Pager({ page, count, onChange }: Props) {
  const t = useTranslations('recordsPage');
  if (count <= 1) return null;
  return (
    <nav aria-label={t('pages')} className="flex items-center justify-between gap-3 text-sm">
      <Button variant="outline" disabled={page <= 1} onClick={() => onChange(page - 1)}>{t('previous')}</Button>
      <span>{t('position', { page, count })}</span>
      <Button variant="outline" disabled={page >= count} onClick={() => onChange(page + 1)}>{t('next')}</Button>
    </nav>
  );
}
