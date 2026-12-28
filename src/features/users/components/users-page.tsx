'use client';

import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/feedback';
import { LoadState } from '@/features/admin/components/load-state';
import { PageHeading } from '@/features/admin/components/page-heading';
import { useData } from '@/features/admin/hooks/use-data';
import { send } from '@/features/admin/send';
import { useSession } from '@/features/auth/components/session-context';
import { PRESETS } from '@/features/auth/permissions';
import { UserForm } from '@/features/users/components/user-form';
import type { PublicUser } from '@/features/users/server/user-service';

const sameList = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((item) => b.includes(item));

function describeAccess(user: PublicUser) {
  if (user.accessLevel === 'super') return 'super';
  if (sameList(user.permissions, PRESETS.admin)) return 'presets.admin';
  return sameList(user.permissions, PRESETS.imam) ? 'presets.imam' : 'custom';
}

export default function UsersPage() {
  const t = useTranslations('users');
  const common = useTranslations('common');
  const session = useSession();
  const { data, status, reload } = useData<{ items: PublicUser[] }>('/api/admin/users');
  const [editing, setEditing] = useState<PublicUser | 'new' | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const edited = editing === 'new' || !editing ? undefined : editing;

  async function setDisabled(user: PublicUser, disabled: boolean) {
    setBusyId(user.id);
    const result = await send(`/api/admin/users/${user.id}`, 'PATCH', { disabled });
    if (result.ok) {
      toast.success(t(disabled ? 'disabledDone' : 'enabledDone', { name: user.name }));
      await reload();
    } else {
      toast.error(result.message || t('saveFailed'));
    }
    setBusyId(null);
  }

  return (
    <div className="space-y-4">
      <PageHeading title={t('title')} description={t('description')}>
        {editing ? null : <Button onClick={() => setEditing('new')}><UserPlus aria-hidden="true" className="h-4 w-4" />{t('add')}</Button>}
      </PageHeading>
      {editing ? (
        <UserForm
          key={edited?.id ?? 'new'}
          user={edited}
          isSelf={edited?.id === session.id}
          onCancel={() => setEditing(null)}
          onSaved={() => { setEditing(null); toast.success(t('saved')); void reload(); }}
        />
      ) : null}
      <LoadState status={status} />
      <ul className="divide-y divide-line">
        {data?.items.map((user) => (
          <li key={user.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 text-sm leading-6">
              <p className="break-words text-base font-semibold">{user.name}{user.id === session.id ? ` (${t('you')})` : ''}</p>
              <p className="break-all text-soft"><bdi>{user.email}</bdi></p>
              <p className="mt-1 flex flex-wrap gap-2">
                <Badge>{t(describeAccess(user))}</Badge>
                {user.disabled ? <Badge tone="danger">{t('disabled')}</Badge> : null}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button variant="outline" onClick={() => { setEditing(user); window.scrollTo({ top: 0 }); }}>{common('edit')}</Button>
              {user.id === session.id ? null : (
                <Button variant="outline" className={user.disabled ? '' : 'text-danger'} busy={busyId === user.id} disabled={busyId !== null} onClick={() => setDisabled(user, !user.disabled)}>{t(user.disabled ? 'enable' : 'disable')}</Button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
