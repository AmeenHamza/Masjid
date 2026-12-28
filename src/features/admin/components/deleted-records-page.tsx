'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, RotateCcw } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { formatDateTime } from '@/features/admin/components/format-date-time';
import { showRecalculatedMonths, type RentChangeResponse } from '@/features/shops/components/recalculated-toast';

type DeletedItem = { resource: string; group: string; label: string; count: number; deletedAt: string; deletedBy: string };

export default function DeletedRecordsPage() {
  const t = useTranslations('deletedRecords');
  const admin = useTranslations('admin');
  const sections = useTranslations('sections');
  const unavailable = useTranslations('unavailable');
  const locale = useLocale();
  const [items, setItems] = useState<DeletedItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [restoring, setRestoring] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/deleted', { credentials: 'include' });
      if (!response.ok) throw new Error();
      setItems((await response.json()).items);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function restore(item: DeletedItem) {
    setRestoring(item.group);
    try {
      const response = await fetch('/api/admin/deleted', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resource: item.resource, group: item.group }),
        credentials: 'include'
      });
      const result = (await response.json().catch(() => null)) as (RentChangeResponse & { message?: string }) | null;
      if (!response.ok) throw new Error(result?.message);
      toast.success(t('restored'));
      showRecalculatedMonths(result);
      await load();
    } catch (error) {
      toast.error((error instanceof Error && error.message) || t('restoreFailed'), { duration: 15000 });
    } finally {
      setRestoring(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-emerald-900/10 bg-white/80 p-4 shadow-sm sm:p-6">
        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{t('title')}</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">{t('description')}</p>
      </div>
      {failed ? <Card role="alert" className="text-rose-700">{unavailable('records')}</Card> : null}
      {!items && !failed ? <Card className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="h-4 w-4 animate-spin" />{admin('loadingRecords')}</Card> : null}
      {items && !items.length ? <Card className="py-10 text-center text-slate-600">{t('empty')}</Card> : null}
      <ul className="space-y-3">
        {items?.map((item) => (
          <li key={item.resource + item.group}>
            <Card className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 text-sm text-slate-600">
                <p className="break-words text-base font-bold text-slate-900">{item.label || '-'}</p>
                <p className="mt-1">{sections(item.resource)} · {t('entries', { count: item.count })}</p>
                <p className="mt-1">{t('deletedOn')}: <bdi>{formatDateTime(item.deletedAt, locale)}</bdi></p>
                <p className="mt-1 break-all">{t('deletedBy')}: <bdi>{item.deletedBy}</bdi></p>
              </div>
              <Button variant="outline" onClick={() => restore(item)} disabled={restoring !== null} className="shrink-0 gap-2">
                {restoring === item.group ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
                {restoring === item.group ? t('restoring') : t('restore')}
              </Button>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
