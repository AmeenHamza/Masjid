'use client';

import type { FormEvent } from 'react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

type AdminLoginFormProps = {
  /** Where to go after signing in. */
  home?: string;
};

export function AdminLoginForm({ home = '/admin' }: AdminLoginFormProps) {
  const router = useRouter();
  const t = useTranslations('auth');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');

    try {
      const formData = new FormData(event.currentTarget);
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(Object.fromEntries(formData.entries())),
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include'
      });

      if (!response.ok) {
        setError(t(response.status === 429 ? 'tooManyAttempts' : response.status === 503 ? 'signInUnavailable' : 'loginFailed'));
        return;
      }

      router.push(home);
      router.refresh();
    } catch {
      setError(t('loginFailed'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-slate-900 px-4 text-white">
      <Card className="reveal w-full max-w-md border-white/20 bg-white/10 p-6 text-white sm:p-8">
        <h1 className="text-3xl font-black tracking-tight">{t('signInTitle')}</h1>
        <p className="mt-2 text-sm text-white/75">{t('adminLoginDescription')}</p>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block">
            <div className="mb-2 text-sm font-semibold">{t('email')}</div>
            <Input name="email" type="email" placeholder={t('enterEmail') || 'Enter your email'} className="border-white/20 bg-white/95 text-slate-900 placeholder:text-slate-400" />
          </label>
          <label className="block">
            <div className="mb-2 text-sm font-semibold">{t('password')}</div>
            <Input name="password" type="password" placeholder={t('enterPassword') || 'Enter your password'} className="border-white/20 bg-white/95 text-slate-900 placeholder:text-slate-400" />
          </label>
          {error ? <p role="alert" className="text-sm text-rose-300">{error}</p> : null}
          <Button type="submit" disabled={loading} className="h-11 w-full rounded-xl bg-amber-400 text-base font-bold text-slate-950 hover:bg-amber-300">
            {loading ? t('signingIn') : t('signIn')}
          </Button>
        </form>
      </Card>
    </main>
  );
}