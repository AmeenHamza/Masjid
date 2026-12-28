/** Draws the app icons. Run `npx tsx scripts/make-icons.ts` after changing the drawing. */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const OUT = path.resolve(__dirname, '../public/icons');
const GREEN = '#0E5A45';
const WALL = '#FBFCFB';

const pointedArch = (x: number, width: number, top: number, bottom: number) => {
  const middle = x + width / 2;
  const shoulder = top + width * 0.72;
  return `M${x} ${bottom}V${shoulder}C${x} ${top + width * 0.35} ${middle - width * 0.16} ${top + width * 0.2} ${middle} ${top}C${middle + width * 0.16} ${top + width * 0.2} ${x + width} ${top + width * 0.35} ${x + width} ${shoulder}V${bottom}Z`;
};

/** The masjid's white wall with three pointed arches. `scale` leaves room for icons that are cut round. */
const drawIcon = (scale: number, background: string) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  ${background ? `<rect width="512" height="512" fill="${background}"/>` : ''}
  <g transform="translate(${256 - 256 * scale} ${256 - 256 * scale}) scale(${scale})">
    <path fill="${WALL}" fill-rule="evenodd" d="M56 440V190Q84 190 98 162Q112 190 140 190H156Q184 190 198 150Q226 140 256 72Q286 140 314 150Q328 190 356 190H372Q400 190 414 162Q428 190 456 190V440Z ${pointedArch(88, 80, 250, 440)} ${pointedArch(200, 112, 200, 440)} ${pointedArch(344, 80, 250, 440)}"/>
  </g>
</svg>`;

const save = (name: string, svg: string, size: number) => sharp(Buffer.from(svg)).resize(size, size).png({ compressionLevel: 9 }).toFile(path.join(OUT, name));

async function main() {
  mkdirSync(OUT, { recursive: true });
  const full = drawIcon(0.92, GREEN);
  await Promise.all([
    save('icon-192.png', full, 192),
    save('icon-512.png', full, 512),
    save('maskable-512.png', drawIcon(0.68, GREEN), 512),
    save('apple-touch-icon.png', drawIcon(0.86, GREEN), 180),
    // Android draws only the outline of this one, in the status bar.
    save('badge-96.png', drawIcon(1.1, ''), 96)
  ]);
  writeFileSync(path.resolve(__dirname, '../src/app/icon.svg'), full.trim());
}

void main();
