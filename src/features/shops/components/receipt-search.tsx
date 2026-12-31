'use client';

import { useState, type FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/control';
import { Notice } from '@/components/ui/feedback';
import { UrduWords } from '@/features/content/components/words';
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
    <Card>
      <CardTitle note={<span id="receipt-search-help">{t('help')}</span>}>{t('title')}</CardTitle>
      <form className="flex flex-col gap-3 sm:flex-row" onSubmit={search}>
        <Input
          name="receipt"
          value={text}
          onChange={(event) => setText(event.target.value)}
          aria-label={t('label')}
          aria-describedby="receipt-search-help"
          placeholder="SR-000123"
          dir="auto"
        />
        <Button className="shrink-0" type="submit" busy={busy}>{t(busy ? 'searching' : 'search')}</Button>
      </form>
      <div aria-live="polite">
        {error ? <Notice tone="danger" role="none" className="mt-4">{error}</Notice> : null}
        {choices.length ? (
          <div className="mt-4">
            <p className="text-sm font-medium">{t('choose', { count: choices.length })}</p>
            <ul className="mt-2 divide-y divide-line rounded-control border border-line">
              {choices.map((record) => (
                <li key={String(record._id)}>
                  <button type="button" onClick={() => onSelect(record)} className="flex min-h-11 w-full flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3 text-start text-sm hover:bg-sunken">
                    <bdi className="font-semibold text-brand">{String(record.serialNumber)}</bdi>
                    <span className="font-semibold"><UrduWords>{[record.shopName, record.ownerName].filter(Boolean).join(' — ')}</UrduWords></span>
                    <span>{formatPeriod({ month: Number(record.month), year: Number(record.year) }, locale)}</span>
                    <span>{formatCurrency(Number(record.paymentAmount ?? 0), 'PKR', locale)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
      {withoutNumber ? <p className="mt-4 text-sm text-soft">{t('withoutNumber', { count: withoutNumber })}</p> : null}
    </Card>
  );
}
