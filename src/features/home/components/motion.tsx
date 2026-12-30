'use client';

import { useEffect } from 'react';

const MOVING = '.reveal, .open-arch, .draw-in';

/**
 * Lets each moving part play once, by the clock, when it comes onto the screen:
 * wherever the visitor stops, it is finished a moment later. Without
 * JavaScript, or with reduced motion, everything is finished from the start.
 */
export function Motion() {
  useEffect(() => {
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting) {
          target.removeAttribute('data-waiting');
          observer.unobserve(target);
        } else target.setAttribute('data-waiting', '');
      }
    });
    const parts = document.querySelectorAll(MOVING);
    parts.forEach((part) => observer.observe(part));
    return () => {
      observer.disconnect();
      parts.forEach((part) => part.removeAttribute('data-waiting'));
    };
  }, []);
  return null;
}
