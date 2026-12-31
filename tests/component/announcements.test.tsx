// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from '../../messages/en.json';
import { SAMPLE_NOTICE } from '../support/sample-data';
import { RecordForm } from '@/features/admin/components/record-form';
import { getNewRecordDefaults, toPayload, type AdminRecord } from '@/features/admin/record';
import { getResourceConfig } from '@/features/admin/resource-config';
import type { ShownAnnouncement } from '@/features/announcements/announcement';
import { AnnouncementBanner } from '@/features/announcements/components/announcement-banner';
import { AnnouncementFields } from '@/features/announcements/components/announcement-fields';
import { AnnouncementPopup } from '@/features/announcements/components/announcement-popup';
import { getNotice, shortenNotice } from '@/features/announcements/notice';
import { readSeen } from '@/features/announcements/seen';

let root: Root;
let page: HTMLElement;
const show = (content: ReactNode) => act(async () => root.render(<NextIntlClientProvider locale="en" messages={en} timeZone="Asia/Karachi">{content}</NextIntlClientProvider>));

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  localStorage.clear();
  document.documentElement.lang = 'en';
  // jsdom has no dialogs.
  HTMLDialogElement.prototype.showModal = function showModal() { this.open = true; };
  HTMLDialogElement.prototype.close = function close() { this.open = false; };
  page = document.body.appendChild(document.createElement('div'));
  root = createRoot(page);
});
afterEach(async () => {
  await act(async () => root.unmount());
  page.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const URDU = '🕌 مسجد کا حق ادا کیجیے!';
const days = { from: '2000-01-01', until: '2999-01-01' };
const notice = getNotice(SAMPLE_NOTICE, 'en');
const important: ShownAnnouncement = { id: 'n1', style: 'Important', ...shortenNotice(notice), amount: '', notice, ...days };
const popup: ShownAnnouncement = { id: 'p1', style: 'Popup', title: 'Title', text: `${URDU}\nThank you!`, amount: '', ...days };

async function open(popups: ShownAnnouncement[]) {
  vi.useFakeTimers();
  await show(<AnnouncementPopup popups={popups} closeLabel="Close" readLabel="I have read it" />);
  await act(async () => { await vi.advanceTimersByTimeAsync(1_300); });
  return page.querySelector('dialog');
}

describe('on the English page', () => {
  it('an important notice shows every part in its order, right to left', async () => {
    const dialog = (await open([important]))!;
    expect(dialog.open).toBe(true);
    const parts = [...dialog.querySelectorAll<HTMLElement>('.notice-poster [lang]')];
    expect(parts.map(({ textContent }) => textContent)).toEqual(Object.values(notice).map((text) => text.replaceAll('*', '')));
    expect(new Set(parts.map(({ lang, dir }) => `${lang} ${dir}`))).toEqual(new Set(['ur rtl']));
    expect([...dialog.querySelectorAll('strong')].map(({ textContent }) => textContent)).toEqual(['اللہ کے گھر کی امانت', '📖 ارشادِ باری تعالیٰ ہے:']);
  });

  it('empty parts are not there at all', async () => {
    const few = getNotice({ titleUr: 'اعلان', signatureUr: 'منجانب' }, 'en');
    const dialog = (await open([{ ...important, notice: few }]))!;
    expect(dialog.querySelectorAll('.notice-alarm, .notice-verse')).toHaveLength(0);
    expect(dialog.querySelector('.notice-paper')!.childNodes).toHaveLength(0);
  });

  it('is seen once, and the next one comes only on the next visit', async () => {
    const dialog = (await open([important, popup]))!;
    expect(readSeen()).toEqual(['n1']);
    await act(async () => [...dialog.querySelectorAll('button')].at(-1)!.click());
    expect(dialog.open).toBe(false);
    await act(async () => root.render(null));
    expect((await open([important, popup]))!.textContent).toContain('Title');
    await act(async () => root.render(null));
    expect(await open([important, popup])).toBeNull();
  });

  it('text of the older styles follows its own letters too, line by line', async () => {
    const lines = (await open([popup]))!.querySelectorAll<HTMLElement>('p span');
    expect([...lines].map(({ dir, lang }) => [dir, lang])).toEqual([['rtl', 'ur'], ['ltr', 'en']]);
    await show(<AnnouncementBanner banners={[{ ...popup, style: 'Banner', text: URDU }]} closeLabel="Close" regionLabel="Announcement" />);
    expect(page.querySelector('strong')!.dir).toBe('ltr');
    expect(page.querySelector<HTMLElement>('p span')!.dir).toBe('rtl');
  });
});

describe('the form', () => {
  const { fields } = getResourceConfig('announcements')!;
  const onSave = vi.fn(async (_values: AdminRecord) => null as { message: string; invalidFields: string[] } | null);
  const openForm = (record: AdminRecord) => show(<RecordForm fields={fields} record={{ ...getNewRecordDefaults('announcements'), ...record }} onSave={onSave} Body={AnnouncementFields} />);
  const box = (name: string) => page.querySelector<HTMLInputElement>(`[name=${name}]`);
  async function type(name: string, value: string) {
    const element = box(name)!;
    const prototype = element instanceof HTMLSelectElement ? HTMLSelectElement.prototype : element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    await act(async () => {
      Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(element, value);
      element.dispatchEvent(new Event(element instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
    });
  }
  const submit = () => act(async () => { page.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  beforeEach(() => onSave.mockClear());

  it('shows the parts of a notice only for an important notice', async () => {
    await openForm({});
    expect([box('bigUr'), box('amount') && 'amount', page.querySelector('.notice')]).toEqual([null, 'amount', null]);
    await type('style', 'Important');
    expect([box('bigUr') && 'big', box('amount'), page.querySelector('.notice') && 'preview']).toEqual(['big', null, 'preview']);
    await type('style', 'Popup');
    expect([box('bigUr'), page.querySelector('.notice')]).toEqual([null, null]);
  });

  it('draws the notice while it is written, and saves without English', async () => {
    await openForm({ style: 'Important' });
    await submit();
    expect(onSave).not.toHaveBeenCalled();
    for (const [name, value] of Object.entries(SAMPLE_NOTICE)) await type(name, value);
    const texts = [...page.querySelectorAll('.notice-poster [lang]')].map(({ textContent }) => textContent);
    expect(texts).toEqual(Object.values(notice).map((text) => text.replaceAll('*', '')));
    await submit();
    expect(onSave.mock.calls[0][0]).toMatchObject(SAMPLE_NOTICE);
  });

  it('opens the English part when its heading is missing', async () => {
    onSave.mockResolvedValueOnce({ message: 'x', invalidFields: ['titleEn'] });
    await openForm({ style: 'Important', titleUr: 'اعلان' });
    expect(box('titleEn')).toBeNull();
    await submit();
    expect(box('titleEn')!.closest('label')!.textContent).toContain(en.notice.headingNeeded);
  });

  it('sends no part of a notice for the other styles', () => {
    expect(Object.keys(toPayload(fields, { style: 'Banner', titleEn: 'A', bigUr: '' }))).not.toContain('bigUr');
  });
});
