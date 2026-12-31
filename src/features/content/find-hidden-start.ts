/** The place in the text of a line-clamped box where the first line that does not fit begins, or undefined when all of it is seen. */
export function findHiddenStart(box: HTMLElement) {
  const end = box.getBoundingClientRect().bottom - (parseFloat(getComputedStyle(box).paddingBottom) || 0);
  const read = new Map<Element, number>();
  const texts = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const text = texts.currentNode as Text;
    // Every line of a text in two languages is an element that knows its place.
    const line = text.parentElement?.closest('[data-start]') ?? box;
    const start = (line === box ? 0 : Number(line.getAttribute('data-start'))) + (read.get(line) ?? 0);
    read.set(line, (read.get(line) ?? 0) + text.data.length);
    for (const { index } of text.data.matchAll(/\S+/g)) {
      const letter = document.createRange();
      letter.setStart(text, index);
      letter.setEnd(text, index + 1);
      const { top, bottom } = letter.getBoundingClientRect();
      if ((top + bottom) / 2 > end) return start + index;
    }
  }
  return undefined;
}
