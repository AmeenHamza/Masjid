'use client';

import { useEffect, useRef, useState } from 'react';
import { buttonStyle } from '@/components/ui/button-style';
import { Sheet, SheetTitle } from '@/components/ui/sheet';
import type { ShownAnnouncement } from '@/features/announcements/announcement';
import { NoticeDialog } from '@/features/announcements/components/notice-dialog';
import { loadLetters } from '@/features/announcements/load-letters';
import { markSeen, readSeen } from '@/features/announcements/seen';
import { TypedText } from '@/features/content/components/typed-text';
import { readScript } from '@/features/content/written-words';
import { getTodayKey } from '@/lib/calculations';

/** Lets the visitor see the page first. */
const DELAY_MS = 1_200;

/** The newest popup or important notice this visitor has not seen, once. Closes with the button, the Escape key or a tap beside it. */
export function AnnouncementPopup({ popups, closeLabel, readLabel }: { popups: ShownAnnouncement[]; closeLabel: string; readLabel: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [popup, setPopup] = useState<ShownAnnouncement | null>(null);

  useEffect(() => {
    let isGone = false;
    const timer = window.setTimeout(async () => {
      const seen = readSeen();
      const today = getTodayKey();
      const next = popups.find((item) => !seen.includes(item.id) && item.from <= today && today <= item.until);
      if (!next) return;
      await loadLetters(Object.values(next.notice ?? { ...next, ...next.button }).join(' '));
      // Never on top of something the visitor has opened.
      if (isGone || document.querySelector('dialog[open]')) return;
      setPopup((current) => current ?? next);
    }, DELAY_MS);
    return () => {
      isGone = true;
      window.clearTimeout(timer);
    };
  }, [popups]);

  useEffect(() => {
    if (!popup || dialog.current?.open) return;
    dialog.current?.showModal();
    markSeen(popup.id);
  }, [popup]);

  if (!popup) return null;
  const close = () => dialog.current?.close();
  if (popup.notice) return <NoticeDialog dialog={dialog} notice={popup.notice} closeLabel={closeLabel} readLabel={readLabel} onClose={close} />;

  return (
    <Sheet dialog={dialog} labelledBy="announcement-title">
      <div className="px-6 pb-6 pt-3">
        <SheetTitle id="announcement-title" closeLabel={closeLabel} onClose={close}><TypedText as="span" className="block">{popup.title}</TypedText></SheetTitle>
        {popup.amount ? <p className="mt-3 bg-spent px-4 py-3 text-heading font-semibold tabular-nums text-on-brand">{popup.amount}</p> : null}
        {popup.text ? <TypedText className="mt-3">{popup.text}</TypedText> : null}
        <div className="mt-6 grid gap-[3px]">
          {popup.button ? <a href={popup.button.href} onClick={close} className={`${buttonStyle('primary', 'lg')} min-h-[3.25rem]`} {...readScript(popup.button.label)}>{popup.button.label}</a> : null}
          <button type="button" onClick={close} className={`${buttonStyle(popup.button ? 'outline' : 'primary', 'lg')} min-h-[3.25rem]`}>{closeLabel}</button>
        </div>
      </div>
    </Sheet>
  );
}
