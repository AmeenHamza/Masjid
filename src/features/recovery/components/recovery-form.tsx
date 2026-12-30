'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { buttonStyle } from '@/components/ui/button-style';
import { Card } from '@/components/ui/card';
import { Checkbox, Field, Input } from '@/components/ui/control';
import { Notice } from '@/components/ui/feedback';
import type { KnownAccount, RecoveryAnswer } from '@/features/recovery/recovery-answer';

type Action = 'create' | 'reset';
type Problem = { name: string; accounts?: KnownAccount[] };
/** These answers only come after the key was accepted, so it is worth saying that it still works. */
const KEY_STILL_VALID = ['invalid', 'emailTaken', 'unknownEmail', 'disabled', 'limited'];

async function sendRecovery(values: object): Promise<RecoveryAnswer> {
  try {
    const response = await fetch('/api/admin/recover', { method: 'POST', body: JSON.stringify(values), headers: { 'Content-Type': 'application/json' }, cache: 'no-store' });
    return await response.json();
  } catch {
    return { ok: false, problem: 'failed' };
  }
}

/** `login` is the normal sign-in page: recovery itself signs nobody in. */
export function RecoveryForm({ login }: { login: string }) {
  const t = useTranslations('recovery');
  const [action, setAction] = useState<Action>('create');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { repeat, acceptLimited, ...values } = Object.fromEntries(new FormData(event.currentTarget));
    // The key works once: a slip of the finger must not lock the new account again.
    if (values.password !== repeat) return setProblem({ name: 'different' });
    setBusy(true);
    setProblem(null);
    const answer = await sendRecovery({ ...values, action, ...(acceptLimited ? { acceptLimited: true } : {}) });
    setBusy(false);
    if (answer.ok) return setDone(answer.email);
    setProblem({ name: answer.problem, accounts: answer.accounts });
  }

  return (
    <main className="grid min-h-screen place-items-center bg-page px-4 py-10 text-ink">
      <Card className="w-full max-w-md sm:p-8">
        <h1 className="text-heading">{t('title')}</h1>
        {done ? (
          <div role="status" className="mt-6 space-y-4">
            <Notice tone="good">{t(action === 'create' ? 'created' : 'changed')} <bdi dir="ltr" className="break-all font-semibold">{done}</bdi></Notice>
            <Notice tone="warn">{t('next')}</Notice>
            <a href={login} className={`${buttonStyle('primary', 'lg')} w-full`}>{t('signIn')}</a>
          </div>
        ) : (
          <>
            <p className="mt-1 text-sm text-soft">{t('description')}</p>
            {/* method="post": if this script has not loaded, the browser must not put the key into the address. */}
            <form method="post" onSubmit={save} className="mt-6 space-y-4">
              <Field label={t('key')} hint={t('keyHelp')}><Input name="key" type="password" required autoComplete="off" spellCheck={false} dir="ltr" /></Field>
              <ActionChoice value={action} onChange={(next) => { setAction(next); setProblem(null); }} />
              {action === 'create' ? <Field label={t('name')}><Input name="name" required maxLength={100} autoComplete="off" dir="auto" /></Field> : null}
              <Field label={t('email')}><Input name="email" type="email" required autoComplete="off" dir="ltr" /></Field>
              <Field label={t('password')} hint={t('passwordHelp')}><Input name="password" type="password" required minLength={12} maxLength={72} autoComplete="new-password" dir="ltr" /></Field>
              <Field label={t('repeat')}><Input name="repeat" type="password" required maxLength={72} autoComplete="new-password" dir="ltr" /></Field>
              {problem ? <ProblemNotice {...problem} /> : null}
              {problem?.name === 'limited' ? <Checkbox name="acceptLimited" label={t('acceptLimited')} /> : null}
              <Button type="submit" size="lg" busy={busy} className="w-full">{t('submit')}</Button>
            </form>
          </>
        )}
      </Card>
    </main>
  );
}

function ActionChoice({ value, onChange }: { value: Action; onChange: (value: Action) => void }) {
  const t = useTranslations('recovery');
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{t('action')}</legend>
      <div className="space-y-2">
        {(['create', 'reset'] as const).map((action) => (
          <label key={action} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-control border border-line-strong px-4 py-2 text-sm font-medium has-[:checked]:border-brand has-[:checked]:bg-brand-tint">
            <input type="radio" name="action" value={action} checked={value === action} onChange={() => onChange(action)} className="h-5 w-5 shrink-0 accent-brand" />
            {t(action)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function ProblemNotice({ name, accounts }: Problem) {
  const t = useTranslations('recovery');
  return (
    <Notice tone="danger">
      <p>{t(`problems.${name}`)}</p>
      {accounts ? (
        <ul className="mt-2 space-y-1">
          {accounts.map(({ email, accessLevel, disabled }) => (
            <li key={email} className="break-words"><bdi className="font-semibold">{email}</bdi>: {t(accessLevel === 'super' ? 'super' : 'limitedUser')}{disabled ? ` (${t('disabledUser')})` : ''}</li>
          ))}
        </ul>
      ) : null}
      {KEY_STILL_VALID.includes(name) ? <p className="mt-2">{t('stillValid')}</p> : null}
    </Notice>
  );
}
