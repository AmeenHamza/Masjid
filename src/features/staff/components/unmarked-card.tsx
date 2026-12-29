'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Card, CardTitle } from '@/components/ui/card';
import { Field, Select } from '@/components/ui/control';
import { useRecordText } from '@/features/admin/hooks/use-record-text';
import { send } from '@/features/admin/send';
import { UNMARKED_RULES, type UnmarkedRule } from '@/features/site-options/options';

export const ATTENDANCE_RULE_API = '/api/admin/attendance-rule';

/** Only for super admins: how a past prayer that nobody marked is shown. No saved mark is changed by it. */
export function UnmarkedCard({ unmarked, onSaved }: { unmarked: UnmarkedRule; onSaved: () => Promise<unknown> }) {
  const t = useTranslations('staffAdmin');
  const text = useRecordText();
  const [busy, setBusy] = useState(false);

  async function save(rule: string) {
    setBusy(true);
    const { ok } = await send(ATTENDANCE_RULE_API, 'PUT', { unmarked: rule });
    if (ok) {
      await onSaved();
      toast.success(t('unmarkedSaved'));
    } else toast.error(t('unmarkedFailed'));
    setBusy(false);
  }

  return (
    <Card>
      <CardTitle note={t('unmarkedNote')}>{t('unmarkedTitle')}</CardTitle>
      <Field label={t('unmarkedLabel')} className="sm:max-w-xs">
        <Select name="unmarked" value={unmarked} disabled={busy} onChange={(event) => void save(event.target.value)}>
          {UNMARKED_RULES.map((rule) => <option key={rule} value={rule}>{text.option(rule)}</option>)}
        </Select>
      </Field>
    </Card>
  );
}
