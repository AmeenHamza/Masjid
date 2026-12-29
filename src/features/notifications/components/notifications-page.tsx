'use client';

import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Notice } from '@/components/ui/feedback';
import { LoadState } from '@/features/admin/components/load-state';
import { PageHeading } from '@/features/admin/components/page-heading';
import { useData } from '@/features/admin/hooks/use-data';
import { send } from '@/features/admin/send';
import { useCan } from '@/features/auth/components/session-context';
import { MessageForm, type MessageValues } from '@/features/notifications/components/message-form';
import { RemindersCard } from '@/features/notifications/components/reminders-card';
import { MessageHistory, type SentMessage } from '@/features/notifications/components/message-history';

const API = '/api/admin/notifications';
type Data = { isSetUp: boolean; subscribers: Record<string, number>; history: SentMessage[] };

export default function NotificationsPage() {
  const t = useTranslations('push');
  const can = useCan('notifications');
  const { data, status, reload } = useData<Data>(API);

  async function sendMessage(values: MessageValues) {
    const result = await send<{ message: Pick<SentMessage, 'delivered' | 'failed' | 'removed'> }>(API, 'POST', values);
    if (!result.ok) {
      toast.error(t('sendFailed'));
      return false;
    }
    const { delivered, failed, removed } = result.data.message;
    toast.success(t('result', { delivered, failed, removed }));
    await reload();
    return true;
  }

  return (
    <div className="space-y-4">
      <PageHeading title={t('adminTitle')} description={t('adminDescription')} />
      <LoadState status={status} />
      {data && !data.isSetUp ? <Notice tone="warn" role="status">{t('notSetUp')}</Notice> : null}
      {data?.isSetUp && can('add') ? <MessageForm subscribers={data.subscribers} onSend={sendMessage} /> : null}
      {data?.isSetUp ? <RemindersCard /> : null}
      {data ? <MessageHistory messages={data.history} /> : null}
    </div>
  );
}
