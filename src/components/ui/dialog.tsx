import type { ReactNode } from 'react';
import * as Radix from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

type DialogProps = {
  title: ReactNode;
  description?: ReactNode;
  /** Absent while closing is not possible, for example while a record is being deleted. */
  onClose?: () => void;
  closeLabel: string;
  /** Stays in sight below the content. */
  footer?: ReactNode;
  /** Typed text must not be lost by a tap next to the dialog. */
  keepOnOutsidePress?: boolean;
  role?: 'dialog' | 'alertdialog';
  wide?: boolean;
  children?: ReactNode;
};

/** On phones a sheet from the bottom edge, on larger screens a window in the middle. Render it only while it is open. */
export function Dialog({ title, description, onClose, closeLabel, footer, keepOnOutsidePress, role = 'dialog', wide, children }: DialogProps) {
  return (
    <Radix.Root open onOpenChange={(open) => { if (!open) onClose?.(); }}>
      <Radix.Portal>
        <Radix.Overlay className="fixed inset-0 z-50 bg-scrim motion-safe:animate-fade" />
        <Radix.Content
          role={role}
          aria-describedby={description ? undefined : ''}
          onInteractOutside={(event) => { if (keepOnOutsidePress) event.preventDefault(); }}
          className={cn('fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-full flex-col rounded-t-panel bg-surface text-ink shadow-raised outline-none motion-safe:animate-rise sm:bottom-auto sm:top-1/2 sm:max-h-[88vh] sm:-translate-y-1/2 sm:rounded-panel', wide ? 'sm:max-w-3xl' : 'sm:max-w-xl')}
        >
          <div className="flex items-start justify-between gap-4 border-b border-line px-4 py-3 sm:px-6">
            <div className="min-w-0 self-center">
              <Radix.Title className="break-words text-subheading">{title}</Radix.Title>
              {description ? <Radix.Description className="mt-1 text-sm leading-6 text-soft">{description}</Radix.Description> : null}
            </div>
            <Radix.Close disabled={!onClose} aria-label={closeLabel} className="grid h-11 w-11 shrink-0 place-items-center rounded-control bg-sunken hover:bg-line">
              <X aria-hidden="true" className="h-5 w-5" />
            </Radix.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">{children}</div>
          {footer ? <div className="flex flex-wrap gap-2 border-t border-line px-4 py-3 sm:justify-end sm:px-6">{footer}</div> : null}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
