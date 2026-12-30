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
import { MediaLarge } from '@/features/media/media-large';
import { getMedia, getMediaTitle } from '@/features/media/record-media';
import { useUpload } from '@/features/uploads/hooks/use-upload';
import { MAX_UPLOAD_BYTES, toMegabytes } from '@/features/uploads/limits';
import { cn } from '@/lib/utils';

type Props = { field: FieldConfig; label: string; form: UseFormReturn<AdminRecord>; error?: string };

/** Upload a picture or video. The address of one can be typed too, but most people never need to see it. */
export function MediaField({ field, label, form, error }: Props) {
  const t = useTranslations('media');
  const id = useId();
  const [isOver, setIsOver] = useState(false);
  const [isAddressOpen, setIsAddressOpen] = useState(false);
  const { state, problem, upload, isRunning, forgetProblem } = useUpload();
  const isBusy = state.step !== 'idle';
  const [address, mediaType] = form.watch([field.name, 'mediaType']);
  const record = { ...form.getValues(), [field.name]: address, mediaType };
  const media = getMedia(record, field.name);
  const isVideo = field.name === 'url' && mediaType === 'video';
  // Saving now would keep the old file.
  const input = form.register(field.name, { required: field.required, validate: () => !isRunning.current });
  const message = isBusy && error ? t('waitForUpload') : problem || error;

  async function choose(file: File | undefined) {
    if (!file || isRunning.current) return;
    const uploaded = await upload(file, isVideo ? 'video' : 'image');
    if (uploaded) form.setValue(field.name, uploaded, { shouldDirty: true, shouldValidate: true });
    // "Please wait" is over, also when the upload failed.
    else if (form.getFieldState(field.name).error?.type === 'validate') form.clearErrors(field.name);
  }

  function remove() {
    forgetProblem();
    form.setValue(field.name, '', { shouldDirty: true });
  }

  return (
    <fieldset className="min-w-0 sm:col-span-2">
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      {media ? <MediaLarge media={media} title={getMediaTitle(record) || label} className="mb-3 h-60" /> : null}
      <div
        onDragOver={(event) => { event.preventDefault(); setIsOver(!isBusy); }}
        onDragLeave={() => setIsOver(false)}
        onDrop={(event) => { event.preventDefault(); setIsOver(false); void choose(event.dataTransfer.files[0]); }}
        className={cn('relative flex flex-wrap items-center gap-2 rounded-control border border-dashed border-line-strong bg-sunken p-3', isOver && 'border-brand bg-brand-tint', message && 'border-danger')}
      >
        <input
          id={id}
          type="file"
          accept={isVideo ? 'video/*' : 'image/*'}
          disabled={isBusy}
          aria-describedby={`${id}-note`}
          onChange={(event) => { void choose(event.target.files?.[0]); event.target.value = ''; }}
          className="peer sr-only"
        />
        <label htmlFor={id} className={cn(buttonStyle('outline'), 'cursor-pointer peer-focus-visible:outline peer-focus-visible:outline-2')}>
          {isBusy ? <Spinner /> : <UploadCloud aria-hidden="true" className="h-4 w-4" />}
          <span className="tabular-nums">{state.step === 'idle' ? t(media ? 'replace' : 'choose') : t(state.step, { percent: 'percent' in state ? state.percent : 0 })}</span>
        </label>
        {media && !isBusy ? <Button variant="outline" onClick={remove}>{t('remove')}</Button> : null}
        <span id={`${id}-note`} className="text-sm text-soft">{t(isVideo ? 'dropVideo' : 'dropImage', { limit: toMegabytes(MAX_UPLOAD_BYTES) })}</span>
        {isBusy ? (
          <div role="progressbar" aria-label={label} aria-valuenow={state.step === 'uploading' ? state.percent : undefined} className="h-1.5 w-full overflow-hidden bg-line">
            <div className={cn('h-full bg-brand transition-[width] duration-quick', state.step !== 'uploading' && 'animate-pulse')} style={{ width: `${state.step === 'uploading' ? state.percent : 100}%` }} />
          </div>
        ) : null}
      </div>
      {message ? <p role="alert" className="mt-1 text-sm text-danger">{message}</p> : null}
      <button type="button" aria-expanded={isAddressOpen} aria-controls={`${id}-address`} onClick={() => setIsAddressOpen(!isAddressOpen)} className="mt-1 min-h-11 text-sm text-soft underline underline-offset-4">{t('useAddress')}</button>
      {/* Always there, because the form reads the address from it. */}
      <div id={`${id}-address`} hidden={!isAddressOpen}>
        <Field label={t('address')}><Input dir="ltr" placeholder="https://" aria-invalid={Boolean(error)} {...input} /></Field>
      </div>
    </fieldset>
  );
}
