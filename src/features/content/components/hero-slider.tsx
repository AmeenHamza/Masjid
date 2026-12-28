'use client';

import { useEffect, useState, type ReactNode } from 'react';

const SLIDE_MS = 6_000;

/** Shows one of the slides, which come ready from the server, and moves on by itself until somebody touches it. */
export function HeroSlider({ slides, texts }: { slides: ReactNode[]; texts: { previous: string; next: string } }) {
  const [index, setIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  // A slide can be removed while the page is open.
  const current = index % slides.length;

  useEffect(() => {
    if (slides.length < 2 || isPaused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setIndex((value) => value + 1), SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [slides.length, isPaused]);

  const move = (step: number) => {
    setIsPaused(true);
    setIndex((value) => (value + step + slides.length) % slides.length);
  };
  const arrow = (step: number, label: string) => (
    <button type="button" aria-label={label} onClick={() => move(step)} className="grid h-11 w-11 place-items-center rounded-full bg-night/70 text-on-night">
      <span aria-hidden="true" className="rtl:-scale-x-100">{step < 0 ? '←' : '→'}</span>
    </button>
  );

  return (
    <div onMouseEnter={() => setIsPaused(true)} onMouseLeave={() => setIsPaused(false)} onFocus={() => setIsPaused(true)} className="relative h-[280px] overflow-hidden rounded-panel sm:h-[360px] lg:h-full lg:min-h-[420px]">
      {slides.map((slide, position) => (
        <div key={position} inert={position !== current} className={`absolute inset-0 transition-opacity duration-500 motion-reduce:transition-none ${position === current ? '' : 'opacity-0'}`}>{slide}</div>
      ))}
      {slides.length > 1 ? <div className="absolute end-4 top-4 flex gap-2">{arrow(-1, texts.previous)}{arrow(1, texts.next)}</div> : null}
    </div>
  );
}
