'use client';

/** Light or dark is only a class on the page, set before it is painted (see `START_SCRIPT`). */
export function ThemeToggle({ label }: { label: string }) {
  function toggle() {
    const isDark = document.documentElement.classList.toggle('dark');
    try {
      localStorage.setItem('theme', isDark ? 'dark' : 'light');
    } catch {
      // Private windows may refuse to store it.
    }
  }

  return (
    <button type="button" onClick={toggle} aria-label={label} title={label} className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-300 dark:border-white/15">
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" /></svg>
    </button>
  );
}
