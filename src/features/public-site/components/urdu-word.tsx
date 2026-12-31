import { LINE_HEIGHT, URDU_WORDS, WORD_BOX, type UrduWord as Word } from '@/features/public-site/urdu-words';

/** One Urdu word beside its English one, which says the same to a screen reader. `size` is the height of its line in rem. */
export function UrduWord({ word, size = 1.75 }: { word: Word; size?: number }) {
  const { left, width, path } = URDU_WORDS[word];
  const { top, height } = WORD_BOX;
  const rem = (units: number) => `${(units * size) / LINE_HEIGHT}rem`;
  // The room for the highest and the lowest strokes takes no space on the page.
  const style = { width: rem(width), height: rem(height), marginTop: rem(top), marginBottom: rem(LINE_HEIGHT - top - height) };
  return <svg aria-hidden="true" viewBox={`${left} ${top} ${width} ${height}`} fill="currentColor" className="shrink-0" style={style}><path d={path} /></svg>;
}
