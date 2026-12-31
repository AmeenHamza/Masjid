'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { CrossMark } from '@/components/ui/sheet';
import { NoticeDesign } from '@/features/announcements/components/notice-design';
import type { Notice } from '@/features/announcements/notice';

type Props = { dialog: RefObject<HTMLDialogElement | null>; notice: Notice; closeLabel: string; readLabel: string; onClose: () => void };

/** An important notice on top of the page. It scrolls inside itself, below a close button that stays. */
export function NoticeDialog({ dialog, notice, closeLabel, readLabel, onClose }: Props) {
  const scroller = useRef<HTMLDivElement>(null);

  // After the dialog has opened: reading begins at the top, and the arrow keys scroll at once.
  useEffect(() => {
    const timer = window.setTimeout(() => scroller.current?.focus({ preventScroll: true }));
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="announcement-title"
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className="notice-dialog m-auto bg-transparent p-0 backdrop:bg-scrim motion-safe:open:animate-rise"
    >
      <button type="button" aria-label={closeLabel} onClick={onClose} className="notice-close"><CrossMark /></button>
      <div ref={scroller} tabIndex={-1} className="notice-scroller">
        <NoticeDesign notice={notice} id="announcement-title">
          <button type="button" onClick={onClose} className="notice-read">{readLabel}</button>
        </NoticeDesign>
      </div>
    </dialog>
  );
}
