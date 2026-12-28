'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { PageHeading } from '@/features/admin/components/page-heading';
import { useCan } from '@/features/auth/components/session-context';
import { MessageForm, type MessageValues } from '@/features/notifications/components/message-form';
import { MessageHistory, type SentMessage } from '@/features/notifications/components/message-history';

type Data = { isSetUp: boolean; subscribers: Record<string, number>; history: SentMessage[] };

export default function NotificationsPage() {
  const t = useTranslations('push');
  const admin = useTranslations('admin');
  const unavailable = useTranslations('unavailable');
  const can = useCan('notifications');
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/notifications');
      if (!response.ok) throw new Error();
      setData(await response.json());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => void load(), [load]);

  async function send(values: MessageValues) {
    const response = await fetch('/api/admin/notifications', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(values) }).catch(() => null);
    const result = await response?.json().catch(() => null);
    if (!response?.ok) {
      toast.error(t('sendFailed'));
      return false;
    }
    toast.success(t('result', { delivered: result.message.delivered, failed: result.message.failed, removed: result.message.removed }));
    await load();
    return true;
  }

  return (
    <div className="space-y-5">
      <PageHeading title={t('adminTitle')} description={t('adminDescription')} />
      {failed ? <Card role="alert" className="text-rose-700">{unavailable('records')}</Card> : null}
      {!data && !failed ? <Card role="status">{admin('loadingRecords')}</Card> : null}
      {data && !data.isSetUp ? <Card role="status" className="border-amber-300 bg-amber-50 text-amber-950">{t('notSetUp')}</Card> : null}
      {data?.isSetUp && can('add') ? <MessageForm subscribers={data.subscribers} onSend={send} /> : null}
      {data ? <MessageHistory messages={data.history} /> : null}
    </div>
  );
}
