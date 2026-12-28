import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { ConfirmDeleteDialog, type DeleteTarget } from '@/features/admin/components/confirm-delete-dialog';
import { send } from '@/features/admin/send';
import type { Locale } from '@/i18n/config';
import { showRecalculatedMonths, type RentChangeResponse } from '@/features/shops/components/recalculated-toast';

/** `ask` opens the confirmation; `dialog` has to stand somewhere on the page. */
export function useDelete(apiPath: string, onDeleted: (target: DeleteTarget) => Promise<unknown>) {
  const t = useTranslations('toast');
  const locale = useLocale() as Locale;
  const [target, setTarget] = useState<DeleteTarget | null>(null);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (!target) return;
    setBusy(true);
    const result = await send<RentChangeResponse>(`${apiPath}/${target.id}${target.scope ? `?scope=${target.scope}` : ''}`, 'DELETE');
    if (result.ok) {
      await onDeleted(target);
      setTarget(null);
      toast.success(t('deletedSuccessfully'));
      showRecalculatedMonths(result.data, t, locale);
    } else {
      toast.error(result.message || t('unableToDeleteRecord'));
    }
    setBusy(false);
  }

  return { ask: setTarget, dialog: <ConfirmDeleteDialog target={target} busy={busy} onConfirm={confirm} onCancel={() => setTarget(null)} /> };
}
