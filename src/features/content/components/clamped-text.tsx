'use client';

import { useEffect, useRef, useState } from 'react';
import { findHiddenStart } from '@/features/content/find-hidden-start';
import { TypedText, type TypedTextProps } from '@/features/content/components/typed-text';

/**
 * A typed text that ends after some lines; `className` holds the line-clamp.
 * The browser only cuts at the edge of the box, and the tall strokes of an Urdu
 * line reach into the line above it. So the lines behind the end are also made
 * invisible. They stay in the page for search engines and screen readers.
 */
export function ClampedText({ children, className = '', ...props }: Omit<TypedTextProps, 'hiddenFrom' | 'hasBold'>) {
  const frame = useRef<HTMLSpanElement>(null);
  const [hiddenFrom, setHiddenFrom] = useState<number>();

  useEffect(() => {
    const box = frame.current?.firstElementChild;
    if (!(box instanceof HTMLElement)) return;
    const measure = () => {
      box.dataset.measured = '';
      setHiddenFrom(findHiddenStart(box));
    };
    measure();
    // The lines break elsewhere on a turned phone and once the Urdu letters have arrived.
    const sizes = new ResizeObserver(measure);
    sizes.observe(box);
    document.fonts.addEventListener('loadingdone', measure);
    return () => {
      sizes.disconnect();
      document.fonts.removeEventListener('loadingdone', measure);
    };
  }, [children]);

  return <span ref={frame} className="contents"><TypedText {...props} className={`clamped ${className}`} hiddenFrom={hiddenFrom}>{children}</TypedText></span>;
}
