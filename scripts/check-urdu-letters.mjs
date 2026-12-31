/**
 * Finds Urdu letters that are cut off, in a real browser: every page is painted
 * with nothing but its Urdu letters, once as it is and once with everything
 * that clips or covers them taken away. Any ink that differs is a fault. See docs/urdu-letters.md.
 *   node scripts/check-urdu-letters.mjs http://localhost:3000 [part/of/parts]
 * PICTURES=folder saves a close-up of every fault. Needs Playwright, which is not part of this project.
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import sharp from 'sharp';
import { findFaults } from './urdu-letters/find-faults.mjs';
import { listVisits, openVisit } from './urdu-letters/visits.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const [origin, share = '1/1'] = process.argv.slice(2);
if (!origin) throw new Error('Usage: node scripts/check-urdu-letters.mjs http://localhost:3000 [part/of/parts]');
const [part, parts] = share.split('/').map(Number);
const TABS = Number(process.env.TABS ?? 2);
const PICTURES = process.env.PICTURES;

const SCALE = 2;
/** The tallest picture the browser draws reliably. */
const TALLEST = 4000;

async function photograph(page) {
  const { width, height } = page.viewportSize();
  const total = await page.evaluate(() => document.documentElement.scrollHeight);
  const pictures = [];
  for (let top = 0; top < Math.max(total, height); top += height) {
    const scrolled = await page.evaluate((y) => { window.scrollTo({ top: y, behavior: 'instant' }); return new Promise((next) => requestAnimationFrame(() => requestAnimationFrame(() => next(window.scrollY)))); }, top);
    const png = await page.screenshot();
    pictures.push({ scrolled, png, ...(await sharp(png).greyscale().raw().toBuffer({ resolveWithObject: true })) });
  }
  return pictures;
}

let saved = 0;
async function savePicture(fault, normal, whole, { width, height }) {
  mkdirSync(PICTURES, { recursive: true });
  const left = Math.max(0, fault.left - 80);
  const top = Math.max(0, fault.top - 80);
  const area = { left, top, width: Math.min(width - left, fault.right - fault.left + 160), height: Math.min(height - top, fault.bottom - fault.top + 160) };
  const [before, after] = await Promise.all([normal, whole].map(({ png }) => sharp(png).extract(area).toBuffer()));
  const file = path.join(PICTURES, `fault-${part}-${++saved}.png`);
  await sharp({ create: { width: area.width * 2 + 12, height: area.height, channels: 3, background: '#c00' } }).composite([{ input: before, left: 0, top: 0 }, { input: after, left: area.width + 12, top: 0 }]).png().toFile(file);
  return file;
}

async function compare(page) {
  await page.evaluate(() => window.letters.paint());
  const normal = await photograph(page);
  const moved = await page.evaluate(() => window.letters.uncut());
  const whole = await photograph(page);
  const found = moved.map((text) => ({ place: `NOT MEASURED, it moved: "${text}"`, dots: 0 }));
  for (const [index, picture] of normal.entries()) {
    const other = whole[index];
    for (const fault of findFaults(picture.data, other.data, picture.info.width)) {
      const [x, y] = [(fault.left + fault.right) / 2 / SCALE, (fault.top + fault.bottom) / 2 / SCALE];
      const place = await page.evaluate(([left, top, scrolled]) => { window.scrollTo({ top: scrolled, behavior: 'instant' }); return window.letters.nameAt(left, top); }, [x, y, picture.scrolled]);
      found.push({ ...fault, place: `${fault.cut * 2 >= fault.dots ? 'cut' : 'part of a hidden line'}: ${place}`, picture, other });
    }
  }
  return found;
}

const faults = new Map();
let [pages, texts] = [0, 0];
async function check(browser, visit) {
  const opened = await openVisit(browser, origin, visit, SCALE, TALLEST);
  try {
    const count = await opened.page.evaluate((root) => window.letters.prepare(root), opened.root);
    texts += count;
    pages += 2;
    if (!count) return;
    // The dark theme needs a picture of its own only when it covers or places something else.
    const [dark, light] = await opened.page.evaluate(() => [window.letters.look(true), window.letters.look(false)]);
    const tight = await opened.page.evaluate(() => window.letters.tight());
    const found = await compare(opened.page);
    found.push(...tight.map((place) => ({ place: `lines too close: ${place}`, dots: 0 })));
    if (dark !== light) found.push({ place: 'NOT MEASURED: the dark theme covers or places texts differently', dots: 0 });
    for (const { place, dots, picture, other, ...fault } of found) {
      const known = faults.get(place) ?? { visits: new Set(), dots: 0 };
      if (PICTURES && picture && dots > known.dots) known.picture = await savePicture(fault, picture, other, picture.info);
      known.visits.add(`${visit.path} ${visit.width}${visit.scene ? ` ${visit.scene}` : ''}`);
      known.dots = Math.max(known.dots, dots);
      faults.set(place, known);
    }
  } finally {
    await opened.close();
  }
}

const started = Date.now();
const browser = await chromium.launch();
const visits = (await listVisits(browser, origin)).filter((_, index) => index % parts === part - 1);
await Promise.all(Array.from({ length: TABS }, async () => {
  for (let visit = visits.shift(); visit; visit = visits.shift()) {
    const { path: address, width, scene = '' } = visit;
    await check(browser, visit).catch((error) => faults.set(`NOT MEASURED: ${error.message.split('\n')[0]}`, { visits: new Set([`${address} ${width} ${scene}`]), dots: 0 }));
  }
}));
await browser.close();

for (const [place, { visits: where, dots, picture }] of [...faults].sort((a, b) => b[1].dots - a[1].dots)) console.log(`FAULT ${place}\n      ${dots} dots, ${where.size} times, such as ${[...where].slice(0, 3).join(', ')}${picture ? `\n      ${picture}` : ''}`);
console.log(`${faults.size ? 'FAILED' : 'PASSED'}: ${faults.size} faults, ${texts} Urdu texts on ${pages} pages (light and dark), ${Math.round((Date.now() - started) / 1000)} s`);
process.exit(faults.size ? 1 : 0);
