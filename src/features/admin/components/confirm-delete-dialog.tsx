'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Notice } from '@/components/ui/feedback';

export type DeleteTarget = {
  id: string;
  /** Names the record, so the wrong one is noticed before it goes. */
  label: string;
  count: number;
  /** "account" deletes every month of a shop, or every day of a staff member. */
  scope?: 'account';
  warning?: 'shop' | 'rentMonth' | 'staff';
};

type Props = { target: DeleteTarget | null; busy: boolean; onConfirm: () => void; onCancel: () => void };

export function ConfirmDeleteDialog({ target, busy, onConfirm, onCancel }: Props) {
  const t = useTranslations('confirmDelete');
  const common = useTranslations('common');
  const admin = useTranslations('admin');
  if (!target) return null;

  return (
    <Dialog
      role="alertdialog"
      title={t('title')}
      description={t('undo')}
      closeLabel={common('close')}
      onClose={busy ? undefined : onCancel}
      footer={
        <>
          <Button variant="outline" onClick={onCancel} disabled={busy}>{common('cancel')}</Button>
          <Button variant="danger" onClick={onConfirm} busy={busy}>{busy ? admin('deleting') : t('confirm')}</Button>
        </>
      }
    >
      <Notice tone="danger" role="none">
        <p className="break-words text-base font-semibold">{target.label}</p>
        <p className="mt-1">{t('count', { count: target.count })}</p>
        {target.warning ? <p className="mt-2">{t(target.warning)}</p> : null}
      </Notice>
    </Dialog>
  );
}
