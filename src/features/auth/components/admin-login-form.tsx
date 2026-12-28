'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/control';
import { Notice } from '@/components/ui/feedback';

const PROBLEMS: Record<number, string> = { 429: 'tooManyAttempts', 503: 'signInUnavailable' };

/** `home` is where to go after signing in. */
export function AdminLoginForm({ home = '/admin' }: { home?: string }) {
  const router = useRouter();
  const t = useTranslations('auth');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/auth/login', { method: 'POST', body: JSON.stringify(values), headers: { 'Content-Type': 'application/json' }, credentials: 'include' });
      if (response.ok) {
        router.push(home);
        router.refresh();
        return;
      }
      setError(t(PROBLEMS[response.status] ?? 'loginFailed'));
    } catch {
      setError(t('signInUnavailable'));
    }
    setBusy(false);
  }

  return (
    <main className="grid min-h-screen place-items-center bg-page px-4 py-10 text-ink">
      <Card className="w-full max-w-md sm:p-8">
        <h1 className="text-heading">{t('signInTitle')}</h1>
        <p className="mt-1 text-sm leading-6 text-soft">{t('adminLoginDescription')}</p>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <Field label={t('email')}><Input name="email" type="email" required autoComplete="username" dir="ltr" /></Field>
          <Field label={t('password')}><Input name="password" type="password" required autoComplete="current-password" dir="ltr" /></Field>
          {error ? <Notice tone="danger">{error}</Notice> : null}
          <Button type="submit" size="lg" busy={busy} className="w-full">{t(busy ? 'signingIn' : 'signIn')}</Button>
        </form>
      </Card>
    </main>
  );
}
