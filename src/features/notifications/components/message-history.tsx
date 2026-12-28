'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Card, CardTitle } from '@/components/ui/card';
import { formatDateTime } from '@/features/admin/components/format-date-time';
import type { Topic } from '@/features/notifications/topics';

export type SentMessage = {
  _id: string;
  topic: Topic;
  titleEn: string;
  titleUr: string;
  bodyEn?: string;
  bodyUr?: string;
  sentBy: string;
  isAutomatic?: boolean;
  status: 'sending' | 'sent';
  delivered: number;
  failed: number;
  removed: number;
  createdAt: string;
};

export function MessageHistory({ messages }: { messages: SentMessage[] }) {
  const t = useTranslations('push');
  const locale = useLocale();
  const [title, body] = locale === 'ur' ? (['titleUr', 'bodyUr'] as const) : (['titleEn', 'bodyEn'] as const);

  return (
    <Card>
      <CardTitle>{t('history')}</CardTitle>
      {messages.length ? (
        <ul className="divide-y divide-line">
          {messages.map((message) => (
            <li key={message._id} className="py-4">
              <p className="font-semibold">{message[title]}</p>
              {message[body] ? <p className="whitespace-pre-line text-sm leading-6">{message[body]}</p> : null}
              <p className="mt-1 text-sm text-soft">
                <bdi>{formatDateTime(message.createdAt, locale)}</bdi>, {t(`topics.${message.topic}`)}, {message.isAutomatic ? t('automatic') : <bdi>{message.sentBy}</bdi>}
              </p>
              <p className="text-sm font-medium">{message.status === 'sent' ? t('result', { delivered: message.delivered, failed: message.failed, removed: message.removed }) : t('sending')}</p>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-soft">{t('noHistory')}</p>}
    </Card>
  );
}
