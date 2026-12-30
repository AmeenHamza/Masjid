'use client';

import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/feedback';
import { formatDateTime } from '@/features/admin/components/format-date-time';
import { LoadState } from '@/features/admin/components/load-state';
import { PageHeading } from '@/features/admin/components/page-heading';
import { useData } from '@/features/admin/hooks/use-data';
import { send } from '@/features/admin/send';
import { showRecalculatedMonths, type RentChangeResponse } from '@/features/shops/components/recalculated-toast';
import { MediaThumbnail } from '@/features/media/media-thumbnail';
import type { Media } from '@/features/media/record-media';
import type { Locale } from '@/i18n/config';

type DeletedItem = { resource: string; group: string; label: string; media: Media | null; count: number; deletedAt: string; deletedBy: string };

export default function DeletedRecordsPage() {
  const t = useTranslations('deletedRecords');
  const sections = useTranslations('sections');
  const toasts = useTranslations('toast');
  const locale = useLocale() as Locale;
  const { data, status, reload } = useData<{ items: DeletedItem[] }>('/api/admin/deleted');
  const [restoring, setRestoring] = useState<string | null>(null);

  async function restore({ resource, group }: DeletedItem) {
    setRestoring(group);
    const result = await send<RentChangeResponse>('/api/admin/deleted', 'POST', { resource, group });
    if (result.ok) {
      toast.success(t('restored'));
      showRecalculatedMonths(result.data, toasts, locale);
      await reload();
    } else {
      toast.error(result.message || t('restoreFailed'), { duration: 15000 });
    }
    setRestoring(null);
  }

  return (
    <div className="space-y-4">
      <PageHeading title={t('title')} description={t('description')} />
      <LoadState status={status} />
      {data && !data.items.length ? <EmptyState>{t('empty')}</EmptyState> : null}
      <ul className="divide-y divide-line">
        {data?.items.map((item) => (
          <li key={item.resource + item.group} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 gap-4 text-sm text-soft">
              {item.media ? <MediaThumbnail media={item.media} title={item.label} /> : null}
              <div className="min-w-0">
              <p className="break-words text-base font-semibold text-ink">{item.label || '-'}</p>
              <p>{sections(item.resource)}, {t('entries', { count: item.count })}</p>
              <p className="break-words">{t('deletedOn')}: <bdi>{formatDateTime(item.deletedAt, locale)}</bdi>, {t('deletedBy')}: <bdi>{item.deletedBy}</bdi></p>
              </div>
            </div>
            <Button variant="outline" onClick={() => restore(item)} busy={restoring === item.group} disabled={restoring !== null} className="shrink-0">
              {restoring === item.group ? null : <RotateCcw aria-hidden="true" className="h-4 w-4" />}
              {t(restoring === item.group ? 'restoring' : 'restore')}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
