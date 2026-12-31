import { isUrdu, writtenIn } from '@/features/content/written-words';

/** Words typed by an admin, in the letters of their own language but aligned like the page around them. */
export const Words = ({ children }: { children: string | null | undefined }) => (children ? <span {...writtenIn(children)}>{children}</span> : null);

/** Urdu inside a line of the page: on an English page it gets the letters and the line height it needs. Everything else stays as it is. */
export const UrduWords = ({ children }: { children: string }) => (isUrdu(children) ? <span {...writtenIn(children)} className="rtl:!leading-[inherit]">{children}</span> : children);
