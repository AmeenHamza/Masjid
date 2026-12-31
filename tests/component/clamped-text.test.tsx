// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Textarea } from '@/components/ui/control';
import { ClampedText } from '@/features/content/components/clamped-text';

let root: Root;
let page: HTMLElement;
const show = (content: ReactNode) => act(async () => root.render(content));

/** jsdom draws nothing: each line break is a line of 20, and the box shows two of them. */
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  Object.defineProperty(document, 'fonts', { configurable: true, value: new EventTarget() });
  HTMLElement.prototype.getBoundingClientRect = () => ({ bottom: 40 }) as DOMRect;
  Range.prototype.getBoundingClientRect = function place(this: Range) {
    const before = document.createRange();
    before.setStart(page, 0);
    before.setEnd(this.startContainer, this.startOffset);
    const blocks = [...page.querySelectorAll('[data-start]')].findIndex((line) => line.contains(this.startContainer));
    const line = blocks >= 0 ? blocks : before.toString().split('\n').length - 1;
    return { top: line * 20, bottom: line * 20 + 20 } as DOMRect;
  };
  document.documentElement.lang = 'en';
  page = document.body.appendChild(document.createElement('div'));
  root = createRoot(page);
});
afterEach(async () => {
  await act(async () => root.unmount());
  page.remove();
  vi.unstubAllGlobals();
});

const hidden = () => [...page.querySelectorAll('.text-transparent')].map(({ textContent }) => textContent).join('|');

it.each([
  ['one language', 'مسجد کا حق\nادا کیجیے\nتیسری سطر\nچوتھی', 'تیسری سطر\nچوتھی'],
  ['two languages', 'مسجد کا حق ادا کیجیے\nThank you\nتیسری سطر بھی', 'تیسری سطر بھی']
])('lines behind the end are invisible but stay in the page, in %s', async (_, text, rest) => {
  await show(<ClampedText className="line-clamp-2">{text}</ClampedText>);
  expect(hidden()).toBe(rest);
  expect(page.textContent).toBe(text.includes('Thank') ? text.replaceAll('\n', '') : text);
  // Measured again, for example after the letters have arrived, it finds the same place.
  await act(async () => { document.fonts.dispatchEvent(new Event('loadingdone')); });
  expect(hidden()).toBe(rest);
});

it('a text that fits is left alone', async () => {
  await show(<ClampedText className="line-clamp-2">{'مسجد\nکیجیے'}</ClampedText>);
  expect(hidden()).toBe('');
});

it('a box for text takes the letters of what is typed', async () => {
  await show(<Textarea defaultValue="گنجینے" />);
  const box = page.querySelector('textarea')!;
  expect(box.lang).toBe('ur');
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box, 'Text');
    box.dispatchEvent(new Event('input', { bubbles: true }));
  });
  expect(box.lang).toBe('en');
});
