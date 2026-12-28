'use client';

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { formatDateTime } from '@/features/admin/components/format-date-time';
import { useSession } from '@/features/auth/components/session-context';
import { can, type Section } from '@/features/auth/permissions';
import { adminResources } from '@/features/admin/resource-config';

type HistoryItem = {
  _id: string;
  at: string;
  adminEmail: string;
  action: 'create' | 'update' | 'delete' | 'restore' | 'recalculate';
  resource: string;
  label: string;
  changes: Array<{ field: string; before: unknown; after: unknown }>;
};

const ACTION_COLORS: Record<HistoryItem['action'], string> = {
  create: 'bg-emerald-100 text-emerald-800',
  update: 'bg-sky-100 text-sky-800',
  delete: 'bg-rose-100 text-rose-800',
  restore: 'bg-amber-100 text-amber-900',
  recalculate: 'bg-slate-200 text-slate-800'
};

export default function HistoryPage() {
  const t = useTranslations('history');
  const admin = useTranslations('admin');
  const sections = useTranslations('sections');
  const fields = useTranslations('fields');
  const unavailable = useTranslations('unavailable');
  const locale = useLocale();
  const session = useSession();
  const sectionKeys = [
    ...adminResources.map(({ key }) => key).filter((key) => can(session, key as Section, 'view')),
    ...(session.isSuper ? ['admin-users', 'visibility'] : [])
  ];
  const [resource, setResource] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: HistoryItem[]; pages: number } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    setData(null);
    setFailed(false);
    fetch(`/api/admin/history?page=${page}&resource=${resource}`, { credentials: 'include' })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error())))
      .then((result) => { if (current) setData(result); })
      .catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [page, resource]);

  function showValue(value: unknown) {
    if (value === null || value === '') return t('emptyValue');
    if (typeof value === 'boolean') return t(value ? 'yes' : 'no');
    const text = String(value);
    return /^\d{4}-\d{2}-\d{2}T/.test(text) ? text.slice(0, 10) : text;
  }

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-emerald-900/10 bg-white/80 p-4 shadow-sm sm:p-6">
        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{t('title')}</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">{t('description')}</p>
        <label className="mt-4 block max-w-xs">
          <span className="mb-2 block text-sm font-semibold">{t('section')}</span>
          <select
            value={resource}
            onChange={(event) => { setResource(event.target.value); setPage(1); }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-emerald-500 focus:outline-none"
          >
            <option value="">{t('allSections')}</option>
            {sectionKeys.map((key) => <option key={key} value={key}>{sections(key)}</option>)}
          </select>
        </label>
      </div>
      {failed ? <Card role="alert" className="text-rose-700">{unavailable('records')}</Card> : null}
      {!data && !failed ? <Card className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="h-4 w-4 animate-spin" />{admin('loadingRecords')}</Card> : null}
      {data && !data.items.length ? <Card className="py-10 text-center text-slate-600">{t('empty')}</Card> : null}
      <ol className="space-y-3">
        {data?.items.map((item) => (
          <li key={item._id}>
            <Card className="p-4 text-sm text-slate-600">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className={ACTION_COLORS[item.action]}>{t(item.action)}</Badge>
                <span>{sections(item.resource)}</span>
              </div>
              <p className="mt-2 break-words text-base font-bold text-slate-900">{item.label || '-'}</p>
              <p className="mt-1 break-all"><bdi>{item.adminEmail}</bdi> · <bdi>{formatDateTime(item.at, locale)}</bdi></p>
              {item.changes.length ? (
                <dl className="mt-3 grid gap-x-6 gap-y-2 rounded-2xl bg-slate-50 p-3 sm:grid-cols-2">
                  {item.changes.map((change) => (
                    <div key={change.field} className="min-w-0">
                      <dt className="font-semibold text-slate-700">{fields.has(change.field) ? fields(change.field) : change.field}</dt>
                      <dd className="break-words">
                        {item.action === 'create' ? null : <><del className="text-rose-700"><bdi>{showValue(change.before)}</bdi></del>{' '}</>}
                        <ins className="text-emerald-800 no-underline"><bdi>{showValue(change.after)}</bdi></ins>
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </Card>
          </li>
        ))}
      </ol>
      {data && data.pages > 1 ? (
        <div className="flex items-center justify-between gap-3">
          <Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t('previous')}</Button>
          <span className="text-sm text-slate-600">{t('page', { page, pages: data.pages })}</span>
          <Button variant="outline" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>{t('next')}</Button>
        </div>
      ) : null}
    </div>
  );
}
