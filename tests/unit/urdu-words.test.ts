import { describe, expect, it } from 'vitest';
import { LINE_HEIGHT, URDU_WORDS, WORD_BOX } from '@/features/public-site/urdu-words';

/** Every corner of a path, with the curves drawn in small steps. */
function readPoints(path: string) {
  const points: Array<[number, number]> = [];
  let [x, y] = [0, 0];
  for (const [, command, list] of path.matchAll(/([A-Z])([^A-Z]*)/g)) {
    const numbers = (list.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    if (!'MLHVQZ'.includes(command)) throw new Error(`Unknown command ${command}`);
    const size = { M: 2, L: 2, H: 1, V: 1, Q: 4 }[command] ?? 1;
    for (let index = 0; index < numbers.length; index += size) {
      const part = numbers.slice(index, index + size);
      if (command === 'H') x = part[0];
      else if (command === 'V') y = part[0];
      else if (command === 'Q') {
        const [fromX, fromY, [bendX, bendY, toX, toY]] = [x, y, part];
        for (let step = 0.05; step < 1; step += 0.05) points.push([(1 - step) ** 2 * fromX + 2 * step * (1 - step) * bendX + step ** 2 * toX, (1 - step) ** 2 * fromY + 2 * step * (1 - step) * bendY + step ** 2 * toY]);
        [x, y] = [toX, toY];
      } else [x, y] = part;
      points.push([x, y]);
    }
  }
  return points;
}

const MARGIN = 0.9;

describe('the Urdu words drawn as shapes', () => {
  it.each(Object.entries(URDU_WORDS))('%s lies whole in its box, with a margin', (_, { left, width, path }) => {
    const points = readPoints(path);
    const [across, down] = [points.map(([x]) => x), points.map(([, y]) => y)];
    expect(Math.min(...across) - left).toBeGreaterThanOrEqual(MARGIN);
    expect(left + width - Math.max(...across)).toBeGreaterThanOrEqual(MARGIN);
    expect(Math.min(...down) - WORD_BOX.top).toBeGreaterThanOrEqual(MARGIN);
    expect(WORD_BOX.top + WORD_BOX.height - Math.max(...down)).toBeGreaterThanOrEqual(MARGIN);
  });

  it('take the height of one line, whatever stands out of it', () => {
    expect(WORD_BOX.top).toBeLessThan(0);
    expect(WORD_BOX.top + WORD_BOX.height).toBeLessThanOrEqual(LINE_HEIGHT);
  });
});
