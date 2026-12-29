'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardTitle } from '@/components/ui/card';
import { Field, Input, Select } from '@/components/ui/control';
import { Notice } from '@/components/ui/feedback';
import { useRecordText } from '@/features/admin/hooks/use-record-text';
import { send } from '@/features/admin/send';
import { getMaghrib, MAX_MAGHRIB_MINUTES, PLACE_LIMITS } from '@/features/prayer-times/maghrib';
import { formatPrayerTime } from '@/features/prayer-times/prayer-activity';
import type { MaghribRule } from '@/features/site-options/options';
import { getTodayKey } from '@/lib/calculations';

export const MAGHRIB_API = '/api/admin/maghrib';
export type MaghribState = { rule: MaghribRule; /** As visitors see it today. */ time: string };

const isWithin = (value: number, [low, high]: readonly [number, number]) => value >= low && value <= high;

/** Only for super admins: whether Maghrib follows the sun, and over which place. */
export function MaghribCard({ state, onSaved }: { state: MaghribState; onSaved: () => Promise<unknown> }) {
  const t = useTranslations('maghrib');
  const common = useTranslations('common');
  const { locale } = useRecordText();
  const { rule } = state;
  const [mode, setMode] = useState(rule.mode);
  // A placeholder is not filled in: only the masjid knows its own place.
  const [latitude, setLatitude] = useState(rule.isPlaceholder ? '' : String(rule.latitude));
  const [longitude, setLongitude] = useState(rule.isPlaceholder ? '' : String(rule.longitude));
  const [minutes, setMinutes] = useState(String(rule.minutes));
  const [time, setTime] = useState(state.time);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const hasPlace = Boolean(latitude || longitude);
  const typed = { latitude: Number(latitude), longitude: Number(longitude) };
  const isPlaceReal = isWithin(typed.latitude, PLACE_LIMITS.latitude) && isWithin(typed.longitude, PLACE_LIMITS.longitude);
  const added = Number(minutes);
  const isReady = (!hasPlace || isPlaceReal) && Number.isInteger(added) && Math.abs(added) <= MAX_MAGHRIB_MINUTES;
  const preview = isReady ? formatPrayerTime(getMaghrib(getTodayKey(), { ...(hasPlace ? typed : rule), minutes: added }), locale) : '-';

  async function save(event: FormEvent) {
    event.preventDefault();
    if (mode === 'automatic' && !isReady) return setProblem(t('checkPlace'));
    setBusy(true);
    setProblem('');
    const result = await send(MAGHRIB_API, 'PUT', mode === 'manual' ? { mode, time } : { mode, minutes: added, ...(hasPlace ? { place: typed } : {}) });
    if (result.ok) {
      toast.success(t('saved'));
      await onSaved();
    } else setProblem(t(mode === 'manual' ? 'manualFailed' : 'saveFailed'));
    setBusy(false);
  }

  return (
    <Card>
      <CardTitle note={t('note')}>{t('title')}</CardTitle>
      {rule.isPlaceholder ? <Notice tone="warn" className="mb-4">{t('placeholder')}</Notice> : null}
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-3">
        <Field label={t('mode')} className="sm:col-span-3">
          <Select name="maghribMode" value={mode} onChange={(event) => setMode(event.target.value as typeof mode)}>
            <option value="automatic">{t('automatic')}</option>
            <option value="manual">{t('manual')}</option>
          </Select>
        </Field>
        {mode === 'automatic' ? (
          <>
            <Field label={t('latitude')} hint={t('latitudeHint')}><Input name="latitude" type="number" step="any" dir="ltr" value={latitude} onChange={(event) => setLatitude(event.target.value)} /></Field>
            <Field label={t('longitude')} hint={t('longitudeHint')}><Input name="longitude" type="number" step="any" dir="ltr" value={longitude} onChange={(event) => setLongitude(event.target.value)} /></Field>
            <Field label={t('minutes')} hint={t('minutesHint')}><Input name="maghribMinutes" type="number" step={1} min={-MAX_MAGHRIB_MINUTES} max={MAX_MAGHRIB_MINUTES} dir="ltr" value={minutes} onChange={(event) => setMinutes(event.target.value)} /></Field>
            <p className="sm:col-span-3" role="status">{t('today')} <strong><bdi dir="ltr">{preview}</bdi></strong></p>
          </>
        ) : <Field label={t('time')} hint={t('timeHint')}><Input name="maghribTime" type="time" required value={time} onChange={(event) => setTime(event.target.value)} /></Field>}
        {problem ? <Notice tone="danger" className="sm:col-span-3">{problem}</Notice> : null}
        <div className="sm:col-span-3"><Button type="submit" busy={busy}>{common('save')}</Button></div>
      </form>
    </Card>
  );
}
