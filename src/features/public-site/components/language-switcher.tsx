'use client';

import type { ReactNode } from 'react';
import type { Locale } from '@/i18n/config';

/** The choice is kept for a year. The address stays the same in both languages. */
export function LanguageSwitcher({ target, label, children }: { target: Locale; label: string; children: ReactNode }) {
  function choose() {
    document.cookie = `NEXT_LOCALE=${target}; path=/; max-age=31536000; samesite=lax`;
    const path = window.location.pathname.replace(/^\/(en|ur)(?=\/|$)/, '') || '/';
    window.location.assign(path + window.location.search);
  }

  return (
    <button type="button" onClick={choose} className="inline-flex min-h-11 min-w-11 items-center justify-center px-2 font-medium">
      <span className="sr-only">{label}: {target === 'ur' ? 'اردو' : ''}</span>
      <span lang={target}>{children}</span>
    </button>
  );
}
