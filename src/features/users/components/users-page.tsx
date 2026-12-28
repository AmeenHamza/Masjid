'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, UserPlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PageHeading } from '@/features/admin/components/page-heading';
import { useSession } from '@/features/auth/components/session-context';
import { PRESETS } from '@/features/auth/permissions';
import { UserForm } from '@/features/users/components/user-form';
import type { PublicUser } from '@/features/users/server/user-service';

const sameList = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((item) => b.includes(item));

export default function UsersPage() {
  const t = useTranslations('users');
  const admin = useTranslations('admin');
  const common = useTranslations('common');
  const unavailable = useTranslations('unavailable');
  const session = useSession();
  const [users, setUsers] = useState<PublicUser[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<PublicUser | 'new' | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/users', { credentials: 'include' });
      if (!response.ok) throw new Error();
      setUsers((await response.json()).items);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function setDisabled(user: PublicUser, disabled: boolean) {
    setBusyId(user.id);
    try {
      const response = await fetch(`/api/admin/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ disabled }),
        credentials: 'include'
      });
      if (!response.ok) throw new Error((await response.json()).message);
      toast.success(t(disabled ? 'disabledDone' : 'enabledDone', { name: user.name }));
      await load();
    } catch (error) {
      toast.error((error instanceof Error && error.message) || t('saveFailed'));
    } finally {
      setBusyId(null);
    }
  }

  function describeAccess(user: PublicUser) {
    if (user.accessLevel === 'super') return t('super');
    if (sameList(user.permissions, PRESETS.admin)) return t('presets.admin');
    if (sameList(user.permissions, PRESETS.imam)) return t('presets.imam');
    return t('custom');
  }

  return (
    <div className="space-y-5">
      <PageHeading title={t('title')} description={t('description')}>
        {editing ? null : <Button onClick={() => setEditing('new')} className="mt-4 gap-2"><UserPlus className="h-4 w-4" />{t('add')}</Button>}
      </PageHeading>
      {editing ? (
        <UserForm
          key={editing === 'new' ? 'new' : editing.id}
          user={editing === 'new' ? undefined : editing}
          isSelf={editing !== 'new' && editing.id === session.id}
          onCancel={() => setEditing(null)}
          onSaved={() => { setEditing(null); toast.success(t('saved')); void load(); }}
        />
      ) : null}
      {failed ? <Card role="alert" className="text-rose-700">{unavailable('records')}</Card> : null}
      {!users && !failed ? <Card className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="h-4 w-4 animate-spin" />{admin('loadingRecords')}</Card> : null}
      <ul className="space-y-3">
        {users?.map((user) => (
          <li key={user.id}>
            <Card className="flex flex-col gap-4 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 text-sm text-slate-600">
                <p className="break-words text-base font-bold text-slate-900">{user.name}{user.id === session.id ? ` (${t('you')})` : ''}</p>
                <p className="mt-1 break-all"><bdi>{user.email}</bdi></p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge className="bg-emerald-100 text-emerald-900">{describeAccess(user)}</Badge>
                  {user.disabled ? <Badge className="bg-rose-100 text-rose-800">{t('disabled')}</Badge> : null}
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <Button variant="outline" onClick={() => { setEditing(user); window.scrollTo({ top: 0 }); }}>{common('edit')}</Button>
                {user.id === session.id ? null : (
                  <Button variant={user.disabled ? 'outline' : 'destructive'} disabled={busyId !== null} onClick={() => setDisabled(user, !user.disabled)} className="gap-2">
                    {busyId === user.id ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    {t(user.disabled ? 'enable' : 'disable')}
                  </Button>
                )}
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
