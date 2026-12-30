'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Field, Select } from '@/components/ui/control';
import { Badge, EmptyState, type Tone } from '@/components/ui/feedback';
import { Pager } from '@/components/ui/pager';
import { formatDateTime } from '@/features/admin/components/format-date-time';
import { LoadState } from '@/features/admin/components/load-state';
import { PageHeading } from '@/features/admin/components/page-heading';
import { useData } from '@/features/admin/hooks/use-data';
import { adminResources } from '@/features/admin/resource-config';
import { useSession } from '@/features/auth/components/session-context';
import { can, type Section } from '@/features/auth/permissions';

type HistoryItem = {
  _id: string;
  at: string;
  adminEmail: string;
  action: 'create' | 'update' | 'delete' | 'restore' | 'recalculate';
  resource: string;
  label: string;
  changes: Array<{ field: string; before: unknown; after: unknown }>;
};

const TONES: Record<HistoryItem['action'], Tone> = { create: 'good', update: 'info', delete: 'danger', restore: 'warn', recalculate: 'neutral' };

export default function HistoryPage() {
  const t = useTranslations('history');
  const sections = useTranslations('sections');
  const session = useSession();
  const [resource, setResource] = useState('');
  const [page, setPage] = useState(1);
  const { data, status } = useData<{ items: HistoryItem[]; pages: number }>(`/api/admin/history?page=${page}&resource=${resource}`);
  const sectionKeys = [
    ...adminResources.map(({ key }) => key).filter((key) => can(session, key as Section, 'view')),
    ...(can(session, 'home-content', 'view') ? ['home-content'] : []),
    ...(session.isSuper ? ['donate-accounts', 'admin-users', 'visibility'] : [])
  ];

  return (
    <div className="space-y-4">
      <PageHeading title={t('title')} description={t('description')} />
      <Field label={t('section')} className="max-w-xs">
        <Select name="section" value={resource} onChange={(event) => { setResource(event.target.value); setPage(1); }}>
          <option value="">{t('allSections')}</option>
          {sectionKeys.map((key) => <option key={key} value={key}>{sections(key)}</option>)}
        </Select>
      </Field>
      {status === 'ready' ? null : <LoadState status={status} />}
      {data && !data.items.length ? <EmptyState>{t('empty')}</EmptyState> : null}
      <ol className="divide-y divide-line">{data?.items.map((item) => <HistoryEntry key={item._id} item={item} />)}</ol>
      {data ? <Pager page={page} count={data.pages} onChange={setPage} /> : null}
    </div>
  );
}

function HistoryEntry({ item }: { item: HistoryItem }) {
  const t = useTranslations('history');
  const sections = useTranslations('sections');
  const fields = useTranslations('fields');
  const locale = useLocale();

  function showValue(value: unknown) {
    if (value === null || value === '') return t('emptyValue');
    if (typeof value === 'boolean') return t(value ? 'yes' : 'no');
    const text = String(value);
    return /^\d{4}-\d{2}-\d{2}T/.test(text) ? text.slice(0, 10) : text;
  }

  return (
    <li className="py-4 text-sm">
      <p className="flex flex-wrap items-center gap-2"><Badge tone={TONES[item.action]}>{t(item.action)}</Badge>{sections(item.resource)}</p>
      <p className="mt-1 break-words text-base font-semibold">{item.label || '-'}</p>
      <p className="break-words text-soft"><bdi>{item.adminEmail}</bdi>, <bdi>{formatDateTime(item.at, locale)}</bdi></p>
      {item.changes.length ? (
        <dl className="mt-2 grid gap-x-6 gap-y-2 bg-sunken p-3 sm:grid-cols-2">
          {item.changes.map((change) => (
            <div key={change.field} className="min-w-0">
              <dt className="font-medium">{fields.has(change.field) ? fields(change.field) : change.field}</dt>
              <dd className="break-words">
                {item.action === 'create' ? null : <><del className="text-danger"><bdi>{showValue(change.before)}</bdi></del>{' '}</>}
                <ins className="text-brand no-underline"><bdi>{showValue(change.after)}</bdi></ins>
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </li>
  );
}
