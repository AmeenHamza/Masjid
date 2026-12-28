'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PRESETS, type PresetName } from '@/features/auth/permissions';
import { PermissionGrid } from '@/features/users/components/permission-grid';
import type { PublicUser } from '@/features/users/server/user-service';

const MIN_PASSWORD_LENGTH = 12;

type Props = {
  /** Absent for a new user. */
  user?: PublicUser;
  /** Nobody can limit their own access, so that part is hidden. */
  isSelf: boolean;
  onSaved: () => void;
  onCancel: () => void;
};

export function UserForm({ user, isSelf, onSaved, onCancel }: Props) {
  const t = useTranslations('users');
  const common = useTranslations('common');
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [password, setPassword] = useState('');
  const [accessLevel, setAccessLevel] = useState(user?.accessLevel ?? 'limited');
  const [permissions, setPermissions] = useState<readonly string[]>(user?.permissions ?? PRESETS.admin);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (accessLevel === 'limited' && !permissions.length) return setError(t('nothingTicked'));
    setSaving(true);
    setError('');
    try {
      const response = await fetch(user ? `/api/admin/users/${user.id}` : '/api/admin/users', {
        method: user ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, accessLevel, permissions, ...(password ? { password } : {}) }),
        credentials: 'include'
      });
      if (response.ok) return onSaved();
      const { message } = await response.json();
      setError(response.status === 409 ? message : t('saveFailed'));
    } catch {
      setError(t('saveFailed'));
    } finally {
      setSaving(false);
    }
  }

  const choices = [
    { value: 'super', label: t('super'), note: t('superNote') },
    { value: 'limited', label: t('limited'), note: t('limitedNote') }
  ] as const;

  return (
    <Card className="bg-white">
      <h2 className="text-lg font-bold">{user ? t('editTitle', { name: user.name }) : t('newTitle')}</h2>
      <form onSubmit={save} className="mt-4 space-y-5">
        <div className="grid gap-4 md:grid-cols-3">
          <label className="block text-sm font-semibold">{t('name')}
            <Input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} autoComplete="off" className="mt-2 font-normal" />
          </label>
          <label className="block text-sm font-semibold">{t('email')}
            <Input required type="email" dir="ltr" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="off" className="mt-2 font-normal" />
          </label>
          <label className="block text-sm font-semibold">{user ? t('newPassword') : t('password')}
            <Input required={!user} type="password" dir="ltr" minLength={MIN_PASSWORD_LENGTH} maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" className="mt-2 font-normal" />
            <span className="mt-1 block font-normal text-slate-600">{t(user ? 'keepPassword' : 'passwordHelp', { count: MIN_PASSWORD_LENGTH })}</span>
          </label>
        </div>

        {isSelf ? <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-700">{t('ownAccess')}</p> : (
          <fieldset>
            <legend className="text-sm font-semibold">{t('access')}</legend>
            <div className="mt-2 grid gap-3 md:grid-cols-2">
              {choices.map((choice) => (
                <label key={choice.value} className="flex cursor-pointer gap-3 rounded-2xl border border-slate-200 p-4 has-[:checked]:border-emerald-700 has-[:checked]:bg-emerald-50">
                  <input type="radio" name="accessLevel" checked={accessLevel === choice.value} onChange={() => setAccessLevel(choice.value)} className="mt-1 h-5 w-5 shrink-0 accent-emerald-700" />
                  <span className="text-sm"><span className="block font-bold">{choice.label}</span><span className="text-slate-600">{choice.note}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {!isSelf && accessLevel === 'limited' ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              {t('startFrom')}
              {(Object.keys(PRESETS) as PresetName[]).map((preset) => (
                <Button key={preset} type="button" variant="outline" onClick={() => setPermissions(PRESETS[preset])}>{t(`presets.${preset}`)}</Button>
              ))}
              <Button type="button" variant="outline" onClick={() => setPermissions([])}>{t('clearAll')}</Button>
            </div>
            <PermissionGrid value={permissions} onChange={setPermissions} />
            <p className="text-sm leading-6 text-slate-600">{t('reportsNote')}</p>
          </div>
        ) : null}

        {error ? <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p> : null}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={saving} className="gap-2">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{common('save')}</Button>
          <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>{common('cancel')}</Button>
        </div>
      </form>
    </Card>
  );
}
