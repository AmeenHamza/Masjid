'use client';

import { useEffect, useRef, useState } from 'react';
import { buttonStyle } from '@/components/ui/button-style';
import { Sheet, SheetTitle } from '@/components/ui/sheet';
import type { ShownAnnouncement } from '@/features/announcements/announcement';
import { markSeen, readSeen } from '@/features/announcements/seen';
import { getTodayKey } from '@/lib/calculations';

/** Lets the visitor see the page first. */
const DELAY_MS = 1_200;

/** The newest popup this visitor has not seen, once. Closes with the button, the Escape key or a tap beside it. */
export function AnnouncementPopup({ popups, closeLabel }: { popups: ShownAnnouncement[]; closeLabel: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [popup, setPopup] = useState<ShownAnnouncement | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const seen = readSeen();
      const today = getTodayKey();
      // Never on top of something the visitor has opened.
      if (document.querySelector('dialog[open]')) return;
      setPopup((current) => current ?? popups.find((item) => !seen.includes(item.id) && item.from <= today && today <= item.until) ?? null);
    }, DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [popups]);

  useEffect(() => {
    if (!popup || dialog.current?.open) return;
    dialog.current?.showModal();
    markSeen(popup.id);
  }, [popup]);

  if (!popup) return null;
  const close = () => dialog.current?.close();

  return (
    <Sheet dialog={dialog} labelledBy="announcement-title">
      <div className="px-6 pb-6 pt-3">
        <SheetTitle id="announcement-title" closeLabel={closeLabel} onClose={close}>{popup.title}</SheetTitle>
        {popup.amount ? <p className="mt-3 bg-spent px-4 py-3 text-heading font-semibold tabular-nums text-on-brand">{popup.amount}</p> : null}
        {popup.text ? <p className="mt-3 whitespace-pre-line">{popup.text}</p> : null}
        <div className="mt-6 grid gap-[3px]">
          {popup.button ? <a href={popup.button.href} onClick={close} className={`${buttonStyle('primary', 'lg')} min-h-[3.25rem]`}>{popup.button.label}</a> : null}
          <button type="button" onClick={close} className={`${buttonStyle(popup.button ? 'outline' : 'primary', 'lg')} min-h-[3.25rem]`}>{closeLabel}</button>
        </div>
      </div>
    </Sheet>
  );
}
