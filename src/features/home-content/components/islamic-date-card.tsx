'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardTitle } from '@/components/ui/card';
import { Field, Select } from '@/components/ui/control';
import { LoadState } from '@/features/admin/components/load-state';
import { useData } from '@/features/admin/hooks/use-data';
import { send } from '@/features/admin/send';
import { CONTENT_API } from '@/features/home-content/components/content-card';
import type { ContentValues } from '@/features/home-content/parts';
import { readHijriCorrection } from '@/features/home-content/read-text';
import { getHijriDate, getTodayKey, makeHijriCorrection, MAX_HIJRI_OFFSET, type HijriCorrection } from '@/lib/calculations';

const OFFSETS = Array.from({ length: MAX_HIJRI_OFFSET * 2 + 1 }, (_, index) => index - MAX_HIJRI_OFFSET);

/** The admin picks today's date as it is locally, instead of having to work out the difference. */
export function IslamicDateCard({ canEdit }: { canEdit: boolean }) {
  const t = useTranslations('homeContent');
  const tHijri = useTranslations('hijri');
  const common = useTranslations('common');
  const { data, status } = useData<{ values: ContentValues }>(`${CONTENT_API}/islamic-date`);
  const [chosen, setChosen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const today = getTodayKey();
  const nameDate = (correction: HijriCorrection | null) => {
    const { day, month, year } = getHijriDate(today, correction);
    return tHijri('date', { day: String(day), month: tHijri(`months.${month}`), year: String(year) });
  };
  // Beside the end of a month, two corrections can give the same date.
  const choices = OFFSETS.map((days) => ({ days, date: nameDate(makeHijriCorrection(today, days)) })).filter(({ date }, index, all) => all.findIndex((other) => other.date === date) === index);
  const shown = nameDate(readHijriCorrection(data?.values));
  const offset = chosen ?? choices.find(({ date }) => date === shown)?.days ?? 0;

  async function save() {
    setBusy(true);
    const { ok } = await send(`${CONTENT_API}/islamic-date`, 'PATCH', makeHijriCorrection(today, offset));
    if (ok) toast.success(t('saved'));
    else toast.error(t('saveFailed'));
    setBusy(false);
  }

  const describe = (days: number) => `(${days ? t(days > 0 ? 'daysAfter' : 'daysBefore', { count: Math.abs(days) }) : t('calculated')})`;

  return (
    <Card>
      <CardTitle note={t('islamic-date.note')}>{t('islamic-date.title')}</CardTitle>
      <LoadState status={status} />
      {data ? (
        <div className="flex flex-wrap items-end gap-3">
          <Field label={t('islamicToday')} className="flex-[1_1_18rem] sm:max-w-md">
            <Select name="hijriOffset" value={offset} disabled={!canEdit} onChange={(event) => setChosen(Number(event.target.value))}>
              {choices.map(({ days, date }) => <option key={days} value={days}>{date} {describe(days)}</option>)}
            </Select>
          </Field>
          {canEdit ? <Button onClick={save} busy={busy}>{common('save')}</Button> : null}
        </div>
      ) : null}
    </Card>
  );
}
