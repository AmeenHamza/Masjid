import { writtenIn } from '@/features/content/written-words';

/** Words typed by an admin, in the letters of their own language but aligned like the page around them. */
export const Words = ({ children }: { children: string | null | undefined }) => (children ? <span {...writtenIn(children)}>{children}</span> : null);
