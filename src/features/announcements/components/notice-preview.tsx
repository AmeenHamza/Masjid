'use client';

import { useState } from 'react';
import { useWatch, type Control } from 'react-hook-form';
import { useLocale, useTranslations } from 'next-intl';
import type { AdminRecord } from '@/features/admin/record';
import { NoticeDesign } from '@/features/announcements/components/notice-design';
import { getNotice } from '@/features/announcements/notice';
import { locales, type Locale } from '@/i18n/config';

/** What visitors will see on a phone, drawn anew with every letter that is typed. */
export function NoticePreview({ control }: { control: Control<AdminRecord> }) {
  const t = useTranslations('notice');
  const [page, setPage] = useState<Locale>(useLocale() as Locale);
  const notice = getNotice(useWatch({ control }), page);

  return (
    <section aria-label={t('preview')} className="min-w-0 self-start lg:sticky lg:top-0">
      <h3 className="text-subheading">{t('preview')}</h3>
      <div className="my-3 grid grid-cols-2 gap-[3px]">
        {locales.map((locale) => (
          <button key={locale} type="button" aria-pressed={page === locale} onClick={() => setPage(locale)} className="min-h-11 border border-line-strong px-2 py-1 text-sm aria-pressed:bg-brand aria-pressed:text-on-brand">
            {t(`pages.${locale}`)}
          </button>
        ))}
      </div>
      <div tabIndex={0} role="group" aria-label={t('preview')} className="mx-auto max-w-[22.5rem] overflow-y-auto overscroll-contain lg:max-h-[62vh]">
        <NoticeDesign notice={{ ...notice, title: notice.title || t('noHeading') }}>
          <p aria-hidden="true" className="notice-read">{t(`read.${page}`)}</p>
        </NoticeDesign>
      </div>
    </section>
  );
}
