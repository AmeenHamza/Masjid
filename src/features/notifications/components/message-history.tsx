'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Card } from '@/components/ui/card';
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
    <Card className="bg-white">
      <h2 className="text-lg font-bold">{t('history')}</h2>
      {messages.length ? (
        <ul className="mt-2">
          {messages.map((message) => (
            <li key={message._id} className="border-t border-slate-200 py-4 first:border-0">
              <p className="font-bold">{message[title]}</p>
              {message[body] ? <p className="whitespace-pre-line text-sm leading-6">{message[body]}</p> : null}
              <p className="mt-1 text-sm text-slate-600">
                {formatDateTime(message.createdAt, locale)} · {t(`topics.${message.topic}`)} · {message.isAutomatic ? t('automatic') : <bdi>{message.sentBy}</bdi>}
              </p>
              <p className="text-sm font-semibold">{message.status === 'sent' ? t('result', { delivered: message.delivered, failed: message.failed, removed: message.removed }) : t('sending')}</p>
            </li>
          ))}
        </ul>
      ) : <p className="mt-2 text-sm text-slate-600">{t('noHistory')}</p>}
    </Card>
  );
}
