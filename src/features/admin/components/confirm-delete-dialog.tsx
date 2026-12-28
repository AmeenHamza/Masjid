'use client';

import { Loader2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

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
  // Dialogs are placed outside the page element that sets the direction.
  const direction = useLocale() === 'ur' ? 'rtl' : 'ltr';

  return (
    <Dialog open={Boolean(target)} onOpenChange={(open) => { if (!open && !busy) onCancel(); }}>
      <DialogContent className="max-h-[90vh] w-[calc(100%-2rem)] overflow-y-auto" role="alertdialog" dir={direction}>
        <DialogHeader className="sm:text-start">
          <DialogTitle className="leading-snug">{t('title')}</DialogTitle>
          <DialogDescription>{t('undo')}</DialogDescription>
        </DialogHeader>
        {target ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
            <p className="break-words text-base font-bold">{target.label}</p>
            <p className="mt-1">{t('count', { count: target.count })}</p>
            {target.warning ? <p className="mt-2">{t(target.warning)}</p> : null}
          </div>
        ) : null}
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onCancel} disabled={busy}>{common('cancel')}</Button>
          <Button variant="destructive" onClick={onConfirm} disabled={busy} className="gap-2">
            {busy ? <><Loader2 className="h-4 w-4 animate-spin" />{admin('deleting')}</> : t('confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
