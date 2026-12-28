'use client';

import { useEffect, useRef, useState } from 'react';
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
    <dialog
      ref={dialog}
      aria-labelledby="announcement-title"
      onClick={(event) => event.target === event.currentTarget && close()}
      className="w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white p-0 text-slate-900 backdrop:bg-black/60"
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 id="announcement-title" className="pt-1.5 text-2xl font-black">{popup.title}</h2>
          <button type="button" aria-label={closeLabel} onClick={close} className="-me-2 grid h-12 w-12 shrink-0 place-items-center text-3xl"><span aria-hidden="true">×</span></button>
        </div>
        {popup.amount ? <p className="mt-3 text-3xl font-black tabular-nums">{popup.amount}</p> : null}
        {popup.text ? <p className="mt-3 whitespace-pre-line leading-7">{popup.text}</p> : null}
        <div className="mt-6 flex flex-wrap gap-3">
          {popup.button ? <a href={popup.button.href} onClick={close} className="inline-flex min-h-12 flex-1 items-center justify-center rounded-xl bg-emerald-700 px-5 font-bold text-white">{popup.button.label}</a> : null}
          <button type="button" onClick={close} className="min-h-12 flex-1 rounded-xl border border-slate-300 px-5 font-bold">{closeLabel}</button>
        </div>
      </div>
    </dialog>
  );
}
