'use client';

import type { Locale } from '@/i18n/config';

/** The choice is kept for a year. The address stays the same in both languages. */
export function LanguageSwitcher({ locale, label }: { locale: Locale; label: string }) {
  function choose(target: Locale) {
    document.cookie = `NEXT_LOCALE=${target}; path=/; max-age=31536000; samesite=lax`;
    const path = window.location.pathname.replace(/^\/(en|ur)(?=\/|$)/, '') || '/';
    window.location.assign(path + window.location.search);
  }

  const option = (target: Locale, text: string) => (
    <button
      type="button"
      lang={target}
      aria-pressed={locale === target}
      onClick={() => locale !== target && choose(target)}
      className="min-h-11 rounded-full px-4 text-sm font-semibold aria-pressed:bg-emerald-700 aria-pressed:text-white"
    >
      {text}
    </button>
  );

  return (
    <div role="group" aria-label={label} className="inline-flex items-center rounded-full border border-slate-300 dark:border-white/15">
      {option('en', 'English')}
      {option('ur', 'اردو')}
    </div>
  );
}
