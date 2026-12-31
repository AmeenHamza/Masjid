import type { ReactNode } from 'react';
import { readScript } from '@/features/content/written-words';

type Props = { children: string; as?: 'p' | 'h2' | 'span'; id?: string; className?: string; /** Words between *stars* are bold, as in a chat. */ hasBold?: boolean };

const BOLD = /\*([^*\n]+)\*/g;
/** Every second piece stood between two stars. */
const showBold = (text: string): ReactNode => text.split(BOLD).map((piece, index) => (index % 2 ? <strong key={index}>{piece}</strong> : piece));

/** A text typed by an admin with its line breaks, as a block of its own: letters, direction and side of the page follow what is written, not the page. */
export function TypedText({ children, as: Tag = 'p', id, className = '', hasBold = false }: Props) {
  const show = hasBold ? showBold : (text: string) => text;
  const whole = readScript(children);
  const lines = children.split('\n');
  const isMixed = lines.some((line) => (readScript(line)?.dir ?? whole?.dir) !== whole?.dir);
  return (
    <Tag id={id} className={`whitespace-pre-line [overflow-wrap:anywhere] ${className}`} {...whole}>
      {isMixed ? lines.map((line, index) => <span key={index} className="block min-h-[1lh] [text-align:match-parent]" {...readScript(line)}>{show(line)}</span>) : show(children)}
    </Tag>
  );
}
