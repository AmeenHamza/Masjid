'use client';

import { useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { ChevronDown } from 'lucide-react';
import { Field, Input, Textarea } from '@/components/ui/control';
import type { AdminRecord } from '@/features/admin/record';
import { NOTICE_PARTS, partField, type NoticeLanguage } from '@/features/announcements/notice';

type Props = { form: UseFormReturn<AdminRecord>; getError: (name: string) => string | undefined };

/** Urdu first. English is folded away until somebody wants it. */
export function NoticeFields({ form, getError }: Props) {
  const t = useTranslations('notice');
  const [isOpen, setIsOpen] = useState(() => NOTICE_PARTS.some(({ name }) => form.getValues(partField(name, 'En'))));
  const isEnglishShown = isOpen || NOTICE_PARTS.some(({ name }) => getError(partField(name, 'En')));

  return (
    <div className="grid content-start gap-6">
      <fieldset className="grid gap-4">
        <legend className="mb-1 text-subheading">{t('urdu')}</legend>
        <p className="text-sm text-soft">{t('help')}</p>
        <Parts language="Ur" form={form} getError={getError} />
      </fieldset>
      <div>
        <button type="button" aria-expanded={isEnglishShown} onClick={() => setIsOpen(!isEnglishShown)} className="flex min-h-11 w-full items-center justify-between gap-3 border-t border-line py-2 text-start text-subheading">
          {t('english')}<ChevronDown aria-hidden="true" className={`h-5 w-5 shrink-0 transition-transform duration-quick ${isEnglishShown ? 'rotate-180' : ''}`} />
        </button>
        <p className="text-sm text-soft">{t('englishHelp')}</p>
        {isEnglishShown ? <div className="mt-4 grid gap-4"><Parts language="En" form={form} getError={getError} /></div> : null}
      </div>
    </div>
  );
}

function Parts({ language, form, getError }: Props & { language: NoticeLanguage }) {
  const t = useTranslations('notice');
  const isUrdu = language === 'Ur';

  return NOTICE_PARTS.map((part) => {
    const name = partField(part.name, language);
    const isHeading = part.name === 'title';
    const error = getError(name);
    const control = {
      ...form.register(name, { required: isHeading && isUrdu }),
      maxLength: part.max,
      lang: isUrdu ? 'ur' : 'en',
      dir: isUrdu ? 'rtl' : 'auto',
      'aria-invalid': Boolean(error)
    };
    return (
      <Field key={name} label={t(`parts.${part.name}`)} hint={t(`hints.${part.name}`)} error={error && isHeading && !isUrdu ? t('headingNeeded') : error}>
        {'isLong' in part ? <Textarea {...control} /> : <Input {...control} />}
      </Field>
    );
  });
}
