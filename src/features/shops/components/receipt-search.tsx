'use client';

import { useState, type FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { formatCurrency, formatPeriod } from '@/lib/calculations';

type Row = Record<string, unknown>;
type Result = { items: Row[]; deleted: number; withoutNumber: number };

type ReceiptSearchProps = {
  /** Entries on this page saved before receipt numbers existed. */
  withoutNumber: number;
  onSelect: (record: Row) => void;
};

/** Finds a rent entry by its Receipt No. in any month, and offers a choice when several match. */
export function ReceiptSearch({ withoutNumber, onSelect }: ReceiptSearchProps) {
  const t = useTranslations('receiptSearch');
  const locale = useLocale() as 'en' | 'ur';
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [choices, setChoices] = useState<Row[]>([]);

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setChoices([]);
    if (!/[\p{L}\p{N}]/u.test(text)) return setError(t('empty'));

    setBusy(true);
    try {
      const response = await fetch(`/api/admin/shop-records?serial=${encodeURIComponent(text)}`, { credentials: 'include' });
      const result = (await response.json()) as Result;
      if (!response.ok) throw new Error();

      if (result.items.length === 1) onSelect(result.items[0]);
      else if (result.items.length) setChoices(result.items);
      else if (result.deleted) setError(t('deleted', { number: text.trim() }));
      else setError(t('notFound', { number: text.trim() }));
    } catch {
      setError(t('failed'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="border-amber-900/10 bg-white/85 shadow-lg">
      <h2 className="mb-1 text-lg font-bold">{t('title')}</h2>
      <p id="receipt-search-help" className="mb-4 text-sm text-slate-600">{t('help')}</p>
      <form className="flex flex-col gap-3 sm:flex-row" onSubmit={search}>
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          aria-label={t('label')}
          aria-describedby="receipt-search-help"
          placeholder="SR-000123"
          className="w-full flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 shadow-sm focus:border-amber-500 focus:outline-none sm:text-sm"
        />
        <Button type="submit" disabled={busy} className="gap-2">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {busy ? t('searching') : t('search')}
        </Button>
      </form>
      <div aria-live="polite">
        {error ? <p className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}
        {choices.length ? (
          <div className="mt-4">
            <p className="text-sm font-semibold text-slate-800">{t('choose', { count: choices.length })}</p>
            <ul className="mt-2 divide-y divide-slate-200 rounded-2xl border border-slate-200">
              {choices.map((record) => (
                <li key={String(record._id)}>
                  <button type="button" onClick={() => onSelect(record)} className="flex min-h-11 w-full flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3 text-start text-sm text-slate-700 hover:bg-amber-50">
                    <bdi className="font-semibold text-amber-700">{String(record.serialNumber)}</bdi>
                    <span className="font-semibold">{[record.shopName, record.ownerName].filter(Boolean).join(' — ')}</span>
                    <span>{formatPeriod({ month: Number(record.month), year: Number(record.year) }, locale)}</span>
                    <span>{formatCurrency(Number(record.paymentAmount ?? 0), 'PKR', locale)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
      {withoutNumber ? <p className="mt-4 text-sm leading-6 text-slate-600">{t('withoutNumber', { count: withoutNumber })}</p> : null}
    </Card>
  );
}
