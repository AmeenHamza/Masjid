'use client';

import { useState } from 'react';

type Props = { value: string; /** Said by screen readers, so that three copy buttons can be told apart. */ label: string; texts: { copy: string; copied: string; failed: string } };

const SHOWN_MS = 2_500;

/** Puts an account number on the clipboard and says so. */
export function CopyButton({ value, label, texts }: Props) {
  const [state, setState] = useState<'copy' | 'copied' | 'failed'>('copy');

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState('copied');
    } catch {
      setState('failed');
    }
    window.setTimeout(() => setState('copy'), SHOWN_MS);
  }

  return (
    <button type="button" onClick={copy} className="inline-flex min-h-11 min-w-28 shrink-0 items-center justify-center border border-on-night/70 px-4 text-sm font-medium transition-colors duration-quick hover:bg-on-night hover:text-deep">
      <span aria-live="polite">{texts[state]}</span>
      <span className="sr-only">: {label}</span>
    </button>
  );
}
