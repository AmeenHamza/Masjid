'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { TOPICS, type Topic } from '@/features/notifications/topics';
import { PUBLIC_PAGES } from '@/features/visibility/public-parts';

const EMPTY = { topic: 'announcements' as Topic, titleEn: '', bodyEn: '', titleUr: '', bodyUr: '', url: '/' };
export type MessageValues = typeof EMPTY;

type Props = { subscribers: Record<string, number>; onSend: (values: MessageValues) => Promise<boolean> };

/** Write in both languages, look at it as visitors will see it, then send. */
export function MessageForm({ subscribers, onSend }: Props) {
  const t = useTranslations('push');
  const common = useTranslations('common');
  const [values, setValues] = useState(EMPTY);
  const [step, setStep] = useState<'write' | 'preview' | 'sending'>('write');
  const change = (name: keyof MessageValues) => (event: { target: { value: string } }) => setValues({ ...values, [name]: event.target.value });
  const count = subscribers[values.topic] ?? 0;

  async function send() {
    setStep('sending');
    const isSent = await onSend(values);
    if (isSent) setValues(EMPTY);
    setStep(isSent ? 'write' : 'preview');
  }

  if (step !== 'write') {
    return (
      <Card className="bg-white">
        <h2 className="text-lg font-bold">{t('preview')}</h2>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Preview language="en" title={values.titleEn} body={values.bodyEn} />
          <Preview language="ur" title={values.titleUr} body={values.bodyUr} />
        </div>
        <p className="mt-4 font-semibold">{t('willReach', { count, topic: t(`topics.${values.topic}`) })}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button onClick={send} disabled={step === 'sending' || count === 0}>{step === 'sending' ? t('sending') : t('send')}</Button>
          <Button variant="outline" onClick={() => setStep('write')} disabled={step === 'sending'}>{t('backToText')}</Button>
        </div>
      </Card>
    );
  }

  return (
    <Card className="bg-white">
      <form className="grid gap-4 lg:grid-cols-2" onSubmit={(event: FormEvent) => { event.preventDefault(); setStep('preview'); }}>
        <Field label={t('topic')}>
          <Select value={values.topic} onChange={change('topic')}>{TOPICS.map((topic) => <option key={topic} value={topic}>{t(`topics.${topic}`)} ({subscribers[topic] ?? 0})</option>)}</Select>
        </Field>
        <Field label={t('opens')}>
          <Select value={values.url} onChange={change('url')}>
            <option value="/">{common('home')}</option>
            {PUBLIC_PAGES.map((page) => <option key={page} value={`/${page}`}>{common(page)}</option>)}
          </Select>
        </Field>
        <Field label={t('titleEn')}><Input required maxLength={80} dir="ltr" lang="en" value={values.titleEn} onChange={change('titleEn')} /></Field>
        <Field label={t('titleUr')}><Input required maxLength={80} dir="rtl" lang="ur" value={values.titleUr} onChange={change('titleUr')} /></Field>
        <Field label={t('bodyEn')}><Textarea maxLength={300} dir="ltr" lang="en" value={values.bodyEn} onChange={change('bodyEn')} /></Field>
        <Field label={t('bodyUr')}><Textarea maxLength={300} dir="rtl" lang="ur" value={values.bodyUr} onChange={change('bodyUr')} /></Field>
        <div><Button type="submit">{t('preview')}</Button></div>
      </form>
    </Card>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block min-w-0 text-sm font-semibold"><span className="mb-2 block">{label}</span>{children}</label>;
}

function Preview({ language, title, body }: { language: 'en' | 'ur'; title: string; body: string }) {
  return (
    <div lang={language} dir={language === 'ur' ? 'rtl' : 'ltr'} className="flex gap-3 rounded-2xl border border-slate-300 bg-slate-50 p-4">
      {/* eslint-disable-next-line @next/next/no-img-element -- a tiny file of this site */}
      <img src="/icons/icon-192.png" alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-lg" />
      <div className="min-w-0">
        <p className="break-words font-bold">{title}</p>
        {body ? <p className="whitespace-pre-line break-words text-sm leading-6">{body}</p> : null}
      </div>
    </div>
  );
}
