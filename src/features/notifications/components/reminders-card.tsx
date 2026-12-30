'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardTitle } from '@/components/ui/card';
import { Notice } from '@/components/ui/feedback';
import { formatDateTime } from '@/features/admin/components/format-date-time';
import { useData } from '@/features/admin/hooks/use-data';
import { send } from '@/features/admin/send';
import { useSession } from '@/features/auth/components/session-context';

const API = '/api/admin/reminders';
/** The scheduler calls every minute. After this long without a call something is wrong. */
const STOPPED_AFTER_MS = 10 * 60_000;

/** Shows whether the scheduler still calls: without it nobody is reminded, and nothing else would tell. */
export function RemindersCard() {
  const t = useTranslations('push');
  const locale = useLocale();
  const { isSuper } = useSession();
  const { data, reload } = useData<{ people: number; lastRunAt: string | null; checkedAt: string }>(API);
  const [busy, setBusy] = useState(false);
  if (!data) return null;

  const { people, lastRunAt, checkedAt } = data;
  const time = lastRunAt ? formatDateTime(lastRunAt, locale) : '';
  const isStopped = Boolean(lastRunAt) && Date.parse(checkedAt) - Date.parse(lastRunAt!) > STOPPED_AFTER_MS;

  async function check() {
    setBusy(true);
    const result = await send<{ delivered: number }>(API, 'POST', {});
    if (result.ok) toast.success(t('jobDone', { count: result.data.delivered }));
    else toast.error(t('jobFailed'));
    await reload();
    setBusy(false);
  }

  return (
    <Card>
      <CardTitle>{t('jobTitle')}</CardTitle>
      <p className="font-medium">{t('jobPeople', { count: people })}</p>
      {!lastRunAt ? <Notice tone="warn" className="mt-3">{t('jobNever')}</Notice> : isStopped ? <Notice tone="warn" className="mt-3">{t('jobStopped', { time })}</Notice> : <p className="mt-1 text-sm text-soft">{t('jobLast', { time })}</p>}
      {isSuper ? <Button variant="outline" className="mt-4" busy={busy} onClick={() => void check()}>{t('jobRun')}</Button> : null}
    </Card>
  );
}
