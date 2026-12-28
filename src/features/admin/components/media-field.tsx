'use client';

import { useId, useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { UploadCloud } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { buttonStyle } from '@/components/ui/button-style';
import { Field, Input } from '@/components/ui/control';
import { Spinner } from '@/components/ui/feedback';
import type { AdminRecord } from '@/features/admin/record';
import type { FieldConfig } from '@/features/admin/resource-config';
import { cn } from '@/lib/utils';

type Props = { field: FieldConfig; label: string; form: UseFormReturn<AdminRecord>; error?: string };

/** Upload a picture or video, or paste the address of one. */
export function MediaField({ field, label, form, error }: Props) {
  const t = useTranslations('media');
  const inputId = useId();
  const [state, setState] = useState<'idle' | 'uploading' | 'over'>('idle');
  const [problem, setProblem] = useState('');
  const address = String(form.watch(field.name) ?? '');
  const kind = form.watch('mediaType') === 'video' ? 'video' : 'image';

  async function upload(file: File | undefined) {
    if (!file) return setState('idle');
    if (!file.type.startsWith(`${kind}/`)) {
      setState('idle');
      return setProblem(t(kind === 'video' ? 'needVideo' : 'needImage'));
    }
    setState('uploading');
    setProblem('');
    try {
      const body = new FormData();
      body.append('file', file);
      body.append('mediaType', kind);
      const response = await fetch('/api/upload', { method: 'POST', body, credentials: 'include' });
      const result = await response.json();
      if (!response.ok || !result.url) return setProblem(result.message || t('failed'));
      form.setValue(field.name, result.url, { shouldDirty: true, shouldValidate: true });
    } catch {
      setProblem(t('failed'));
    } finally {
      setState('idle');
    }
  }

  return (
    <fieldset className="min-w-0 sm:col-span-2">
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      {address ? <Preview address={address} kind={kind} /> : null}
      <div
        onDragOver={(event) => { event.preventDefault(); if (state === 'idle') setState('over'); }}
        onDragLeave={() => setState((current) => (current === 'over' ? 'idle' : current))}
        onDrop={(event) => { event.preventDefault(); void upload(event.dataTransfer.files[0]); }}
        className={cn('relative flex flex-wrap items-center gap-2 rounded-control border border-dashed border-line-strong bg-sunken p-3', state === 'over' && 'border-brand bg-brand-tint')}
      >
        <input
          id={inputId}
          type="file"
          accept={kind === 'video' ? 'video/*' : 'image/*'}
          disabled={state === 'uploading'}
          onChange={(event) => { void upload(event.target.files?.[0]); event.target.value = ''; }}
          className="peer sr-only"
        />
        <label htmlFor={inputId} className={cn(buttonStyle('outline'), 'cursor-pointer peer-focus-visible:outline peer-focus-visible:outline-2')}>
          {state === 'uploading' ? <Spinner /> : <UploadCloud aria-hidden="true" className="h-4 w-4" />}
          {t(state === 'uploading' ? 'uploading' : address ? 'replace' : 'choose')}
        </label>
        {address ? <Button variant="outline" onClick={() => form.setValue(field.name, '', { shouldDirty: true })}>{t('remove')}</Button> : null}
        <span className="text-sm text-soft">{t(kind === 'video' ? 'dropVideo' : 'dropImage')}</span>
      </div>
      <Field label={t('address')} error={problem || error} className="mt-3">
        <Input dir="ltr" placeholder="https://" aria-invalid={Boolean(error)} {...form.register(field.name, { required: field.required })} />
      </Field>
    </fieldset>
  );
}

function Preview({ address, kind }: { address: string; kind: 'image' | 'video' }) {
  const style = 'mb-3 max-h-60 w-full rounded-control bg-sunken object-contain';
  if (kind === 'video') return <video src={address} className={style} controls muted playsInline />;
  // eslint-disable-next-line @next/next/no-img-element -- the file was only just chosen
  return <img src={address} alt="" className={style} />;
}
