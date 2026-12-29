'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card, CardTitle } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/control';
import { Notice } from '@/components/ui/feedback';
import { send } from '@/features/admin/send';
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
  const [accessLevel, setAccessLevel] = useState(user?.accessLevel ?? 'limited');
  // A new user starts with nothing, so every access is given on purpose.
  const [permissions, setPermissions] = useState<readonly string[]>(user?.permissions ?? []);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (accessLevel === 'limited' && !permissions.length) return setError(t('nothingTicked'));
    const { name, email, password } = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    const result = await send(user ? `/api/admin/users/${user.id}` : '/api/admin/users', user ? 'PATCH' : 'POST', { name, email, accessLevel, permissions, ...(password ? { password } : {}) });
    if (result.ok) return onSaved();
    // Every other refusal is about a field of this form, and those are named beside the boxes.
    setError(result.invalidFields.length || !result.message ? t('saveFailed') : result.message);
    setBusy(false);
  }

  return (
    <Card>
      <CardTitle>{user ? t('editTitle', { name: user.name }) : t('newTitle')}</CardTitle>
      <form onSubmit={save} className="space-y-6">
        <div className="grid gap-4 md:grid-cols-3">
          <Field label={t('name')}><Input name="name" required maxLength={100} defaultValue={user?.name} autoComplete="off" dir="auto" /></Field>
          <Field label={t('email')}><Input name="email" required type="email" dir="ltr" defaultValue={user?.email} autoComplete="off" /></Field>
          <Field label={t(user ? 'newPassword' : 'password')} hint={t(user ? 'keepPassword' : 'passwordHelp', { count: MIN_PASSWORD_LENGTH })}>
            <Input name="password" required={!user} type="password" dir="ltr" minLength={MIN_PASSWORD_LENGTH} maxLength={72} autoComplete="new-password" />
          </Field>
        </div>
        {isSelf ? <Notice>{t('ownAccess')}</Notice> : <AccessChoice value={accessLevel} onChange={setAccessLevel} />}
        {!isSelf && accessLevel === 'limited' ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
              {t('startFrom')}
              {(Object.keys(PRESETS) as PresetName[]).map((preset) => (
                <Button key={preset} variant="outline" onClick={() => setPermissions(PRESETS[preset])}>{t(`presets.${preset}`)}</Button>
              ))}
              <Button variant="outline" onClick={() => setPermissions([])}>{t('clearAll')}</Button>
            </div>
            <PermissionGrid value={permissions} onChange={setPermissions} />
            <p className="max-w-prose text-sm text-soft">{t('reportsNote')}</p>
          </div>
        ) : null}
        {error ? <Notice tone="danger">{error}</Notice> : null}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" busy={busy}>{common('save')}</Button>
          <Button variant="outline" onClick={onCancel} disabled={busy}>{common('cancel')}</Button>
        </div>
      </form>
    </Card>
  );
}

function AccessChoice({ value, onChange }: { value: PublicUser['accessLevel']; onChange: (value: PublicUser['accessLevel']) => void }) {
  const t = useTranslations('users');
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{t('access')}</legend>
      <div className="grid gap-3 md:grid-cols-2">
        {(['super', 'limited'] as const).map((level) => (
          <label key={level} className="flex cursor-pointer gap-3 rounded-control border border-line-strong p-4 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand-tint">
            <input type="radio" name="accessLevel" checked={value === level} onChange={() => onChange(level)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand" />
            <span><span className="block font-semibold">{t(level)}</span><span className="text-soft">{t(`${level}Note`)}</span></span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
