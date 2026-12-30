'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardTitle, Facts } from '@/components/ui/card';
import { Field, Input, Select, Textarea } from '@/components/ui/control';
import { Notice } from '@/components/ui/feedback';
import { useRecordText } from '@/features/admin/hooks/use-record-text';
import type { AdminRecord } from '@/features/admin/record';
import { send } from '@/features/admin/send';
import { showRecalculatedMonths, type RentChangeResponse } from '@/features/shops/components/recalculated-toast';
import { correctPayment, getBalanceBroughtIn, getCreditBroughtIn, getRentRecord, startPayment, toRentRequest } from '@/features/shops/rent-payment';
import { calculateRentMonth, getLatestRecordPerShop, getShopKey } from '@/lib/calculations';

type Props = {
  apiPath: string;
  records: AdminRecord[];
  /** A month that is already recorded and has to be corrected. */
  correcting: AdminRecord | null;
  onSaved: (record: AdminRecord) => Promise<unknown>;
  onDone: () => void;
};

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

/** Records what a tenant paid for a month, or corrects it. */
export function RentPaymentForm({ apiPath, records, correcting, onSaved, onDone }: Props) {
  const t = useTranslations('rent');
  const common = useTranslations('common');
  const fields = useTranslations('fields');
  const toasts = useTranslations('toast');
  const text = useRecordText();
  const card = useRef<HTMLDivElement>(null);
  const [payment, setPayment] = useState(() => (correcting ? correctPayment(correcting) : startPayment(records)));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  useEffect(() => { if (correcting) card.current?.scrollIntoView({ block: 'start' }); }, [correcting]);

  const shops = getLatestRecordPerShop(records);
  const newest = shops.find((shop) => getShopKey(shop) === payment.shopKey);
  const rentRecord = getRentRecord(records, payment.shopKey, payment);
  const monthlyRent = Number(rentRecord?.monthlyRent ?? 0);
  const previousCredit = payment.shopKey ? getCreditBroughtIn(records, payment.shopKey, payment) : 0;
  const { due, creditAmount } = calculateRentMonth({ ...payment, previousCredit, monthlyRent });
  const set = (name: 'date' | 'previousBalance' | 'paymentAmount' | 'note') => (event: { target: { value: string } }) => setPayment({ ...payment, [name]: event.target.value });

  function setPeriod(period: { month?: number; year?: number }) {
    const next = { ...payment, ...period };
    setPayment({ ...next, previousBalance: next.shopKey ? getBalanceBroughtIn(records, next.shopKey, next) : '' });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!rentRecord) return setProblem(t('chooseShop'));
    setBusy(true);
    setProblem('');
    // POST adds the month, or corrects it if it is already recorded.
    const result = await send<NonNullable<RentChangeResponse> & { item?: AdminRecord }>(apiPath, 'POST', toRentRequest(payment, rentRecord));
    if (result.ok) {
      setPayment(startPayment([]));
      toast.success(toasts('updatedSuccessfully'));
      showRecalculatedMonths(result.data, toasts, text.locale);
      await onSaved(result.data.item ?? rentRecord);
    } else {
      setProblem(result.message || toasts('unableToSaveRecord'));
    }
    setBusy(false);
  }

  return (
    <Card id="rent-payment" ref={card} className="scroll-mt-20">
      <CardTitle note={correcting ? t('correctNote', { period: `${text.month(payment.month)} ${payment.year}` }) : t('payNote')}>{t(correcting ? 'correct' : 'pay')}</CardTitle>
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={save}>
        <Field label={t('selectShop')} className="sm:col-span-2">
          <Select name="shop" required value={payment.shopKey} onChange={(event) => setPayment(startPayment(records, event.target.value))} disabled={Boolean(correcting)}>
            <option value="">{t('selectShop')}</option>
            {shops.map((shop) => <option key={getShopKey(shop)} value={getShopKey(shop)}>{[shop.shopName, shop.ownerName].filter(Boolean).join(' — ')}</option>)}
          </Select>
        </Field>
        <Field label={t('forMonth')} hint={t(correcting ? 'monthLocked' : 'forMonthHint')}>
          <Select name="month" value={payment.month} onChange={(event) => setPeriod({ month: Number(event.target.value) })} disabled={Boolean(correcting)}>
            {MONTHS.map((month) => <option key={month} value={month}>{text.month(month)}</option>)}
          </Select>
        </Field>
        <Field label={t('forYear')}>
          <Input name="year" type="number" required min={1900} max={2200} value={payment.year || ''} onChange={(event) => setPeriod({ year: Number(event.target.value) })} disabled={Boolean(correcting)} />
        </Field>
        <Field label={t('paymentAmount')}><Input name="paymentAmount" type="number" min={0} step="any" value={payment.paymentAmount} onChange={set('paymentAmount')} /></Field>
        <Field label={t('paidOn')} hint={t('paidOnHint')}><Input name="date" type="date" required value={payment.date} onChange={set('date')} /></Field>
        <Field label={fields('previousBalance')}><Input name="previousBalance" type="number" min={0} step="any" value={payment.previousBalance} onChange={set('previousBalance')} /></Field>
        <Facts
          className="self-end sm:grid-cols-1"
          items={[
            { label: common('monthlyRent'), value: text.money(monthlyRent) },
            ...(previousCredit ? [{ label: t('creditBefore'), value: text.money(previousCredit) }] : []),
            { label: t('dueBefore'), value: text.money(due) },
            { label: t('lastRecorded'), value: newest ? `${text.month(newest.month)} ${newest.year ?? ''}` : '-' }
          ]}
        />
        <Field label={common('note')} className="sm:col-span-2"><Textarea name="note" value={payment.note} onChange={set('note')} /></Field>
        {payment.shopKey && creditAmount ? <Notice tone="good" role="status" className="sm:col-span-2">{t('creditAfter', { amount: text.money(creditAmount) })}</Notice> : null}
        {problem ? <Notice tone="danger" className="sm:col-span-2">{problem}</Notice> : null}
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button type="submit" busy={busy}>{t(correcting ? 'saveCorrection' : 'savePayment')}</Button>
          <Button variant="outline" disabled={busy} onClick={() => { setPayment(startPayment([])); setProblem(''); onDone(); }}>{correcting ? common('cancel') : t('reset')}</Button>
        </div>
      </form>
    </Card>
  );
}
