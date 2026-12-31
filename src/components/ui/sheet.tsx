import type { ReactNode, RefObject } from 'react';

type SheetProps = { dialog: RefObject<HTMLDialogElement | null>; labelledBy: string; children: ReactNode };

/** The browser's own dialog, for the public pages: from the bottom edge on phones, in the middle on larger screens. A tap beside it closes it. */
export function Sheet({ dialog, labelledBy, children }: SheetProps) {
  return (
    <dialog
      ref={dialog}
      aria-labelledby={labelledBy}
      onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}
      className="mb-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto overscroll-contain bg-transparent p-0 text-start text-ink backdrop:bg-scrim motion-safe:open:animate-rise sm:m-auto sm:max-w-md"
    >
      <div aria-hidden="true" className="carved-edge text-surface" />
      <div className="bg-surface">{children}</div>
    </dialog>
  );
}

export function SheetTitle({ id, closeLabel, onClose, children }: { id: string; closeLabel: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <h2 id={id} className="min-w-0 flex-1 self-center break-words text-subheading font-semibold">{children}</h2>
      <button type="button" aria-label={closeLabel} onClick={onClose} className="grid h-11 w-11 shrink-0 place-items-center bg-sunken"><CrossMark /></button>
    </div>
  );
}

export function CrossMark() {
  return <svg aria-hidden="true" viewBox="0 0 18 18" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M3 3L15 15M15 3L3 15" /></svg>;
}
