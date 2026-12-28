'use client';

import type { ReactNode } from 'react';
import { LANGUAGE_COOKIE } from '@/i18n/address-rules';
import type { Locale } from '@/i18n/config';

/** The choice is kept for a year. The address stays the same in both languages. */
export function LanguageSwitcher({ target, label, children }: { target: Locale; label: string; children: ReactNode }) {
  function choose() {
    document.cookie = `${LANGUAGE_COOKIE}=${target}; path=/; max-age=31536000; samesite=lax`;
    const path = window.location.pathname.replace(/^\/(en|ur)(?=\/|$)/, '') || '/';
    window.location.assign(path + window.location.search);
  }

  return (
    // The name is an attribute and not hidden text: Urdu letters on an English page would load the large Urdu font.
    <button type="button" onClick={choose} aria-label={`${label}: ${target === 'ur' ? 'اردو' : 'English'}`} className="inline-flex min-h-12 min-w-16 shrink-0 items-center justify-center border-2 border-current px-3 font-semibold">
      <span lang={target}>{children}</span>
    </button>
  );
}
