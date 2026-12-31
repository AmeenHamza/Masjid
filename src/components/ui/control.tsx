import { useEffect, useImperativeHandle, useRef, type InputHTMLAttributes, type ReactNode, type Ref, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { isUrdu } from '@/features/content/written-words';
import { cn } from '@/lib/utils';

const CONTROL = 'w-full rounded-control border border-line-strong bg-surface px-3 text-base text-ink outline-none transition-colors duration-quick placeholder:text-soft focus:border-brand focus:ring-2 focus:ring-brand/25 disabled:cursor-not-allowed disabled:bg-sunken disabled:text-soft aria-[invalid=true]:border-danger sm:text-sm';

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(CONTROL, 'h-11', className)} {...props} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(CONTROL, 'h-11', className)} {...props} />;
}

/** Urdu needs its own line height and more room at the top, whatever the language of the page. */
const readLanguage = (box: HTMLTextAreaElement) => { box.lang = isUrdu(box.value) ? 'ur' : document.documentElement.lang; };

export function Textarea({ className, ref, onChange, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { ref?: Ref<HTMLTextAreaElement> }) {
  const box = useRef<HTMLTextAreaElement>(null);
  useImperativeHandle(ref, () => box.current!);
  // After every drawing: the form fills the box without telling it.
  useEffect(() => { if (box.current && !props.lang) readLanguage(box.current); });
  return <textarea ref={box} className={cn(CONTROL, 'min-h-24 py-2', className)} onChange={(event) => { if (!props.lang) readLanguage(event.target); onChange?.(event); }} {...props} />;
}

type FieldProps = { label: string; hint?: string; error?: string; className?: string; children: ReactNode };

/** A label with its control, and below it what to type or what is wrong. */
export function Field({ label, hint, error, className, children }: FieldProps) {
  return (
    <label className={cn('block min-w-0', className)}>
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {error ? <span role="alert" className="mt-1 block text-sm text-danger">{error}</span> : null}
      {hint && !error ? <span className="mt-1 block text-sm text-soft">{hint}</span> : null}
    </label>
  );
}

export function Checkbox({ label, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className={cn('flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium', className)}>
      <input type="checkbox" className="h-5 w-5 shrink-0 accent-brand" {...props} />
      {label}
    </label>
  );
}
