import { URDU_WORDS, type UrduWord as Word } from '@/features/public-site/urdu-words';

const HEIGHT = 56;

/** One Urdu word beside its English one, which says the same to a screen reader. */
export function UrduWord({ word, className = 'h-7' }: { word: Word; className?: string }) {
  const { width, path } = URDU_WORDS[word];
  return <svg aria-hidden="true" viewBox={`0 0 ${width} ${HEIGHT}`} fill="currentColor" className={`w-auto shrink-0 ${className}`}><path d={path} /></svg>;
}
