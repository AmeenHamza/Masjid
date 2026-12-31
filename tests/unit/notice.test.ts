import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import { getNotice, getMissingTitles, NOTICE_PARTS, shortenNotice } from '@/features/announcements/notice';
import { readScript } from '@/features/content/written-words';
import { getFieldsOf, getResourceConfig } from '@/features/admin/resource-config';
import { SAMPLE_NOTICE } from '../support/sample-data';

describe('the direction of a typed text', () => {
  it.each([
    ['🕌 مسجد کا حق ادا کیجیے!', 'ur', 'rtl'],
    ['⚠️ 13 لاکھ روپے ⚠️', 'ur', 'rtl'],
    ['(سورۃ النساء: 58)', 'ur', 'rtl'],
    ['PTA کا اجلاس کل نماز کے بعد ہوگا', 'ur', 'rtl'],
    ['"Welcome!"', 'en', 'ltr'],
    ['The words جزاک اللہ mean a great thank you', 'ur', 'ltr']
  ])('of %s', (text, lang, dir) => expect(readScript(text)).toEqual({ lang, dir }));

  it('is left to the surroundings without any letters', () => {
    expect([readScript('⚠️ 13 !'), readScript(''), readScript(undefined)]).toEqual([undefined, undefined, undefined]);
  });
});

describe('an important notice', () => {
  it('is shown in Urdu on the English page while no English is written', () => {
    expect(getNotice(SAMPLE_NOTICE, 'en')).toEqual(getNotice(SAMPLE_NOTICE, 'ur'));
    expect(getNotice({ ...SAMPLE_NOTICE, titleEn: 'IMPORTANT ANNOUNCEMENT' }, 'en').title).toBe(SAMPLE_NOTICE.titleUr);
  });

  it('never mixes the two languages', () => {
    const notice = getNotice({ ...SAMPLE_NOTICE, titleEn: 'Notice', textEn: 'Text' }, 'en');
    expect(Object.fromEntries(Object.entries(notice).filter(([, text]) => text))).toEqual({ title: 'Notice', text: 'Text' });
  });

  it('can be a heading alone', () => {
    expect(getNotice({ titleEn: 'Notice', titleUr: 'اعلان' }, 'en').title).toBe('Notice');
    expect(shortenNotice(getNotice({ titleUr: 'اعلان' }, 'en'))).toEqual({ title: 'اعلان', text: '' });
  });

  it('has a short version for the Home page, without stars and warning signs', () => {
    expect(shortenNotice(getNotice(SAMPLE_NOTICE, 'ur'))).toEqual({
      title: '🚨 اہم اعلان و تنبیہ 🚨',
      text: '🕌 مسجد کا حق ادا کیجیے!\nمسجد کی دکانوں کے کرایہ اور بقایاجات کی رقم 13 لاکھ روپے سے تجاوز کر چکی ہے'
    });
    expect(shortenNotice(getNotice({ titleUr: 'اعلان', warningUr: '*کل* اجلاس ہوگا۔' }, 'ur')).text).toBe('کل اجلاس ہوگا۔');
    expect(shortenNotice(getNotice({ titleUr: 'اعلان', textUr: 'لفظ '.repeat(200) }, 'ur')).text.length).toBeLessThanOrEqual(201);
  });

  it('needs an Urdu heading, and an English one only with other English words', () => {
    expect(getMissingTitles({ style: 'Important', titleUr: 'اعلان' })).toEqual([]);
    expect(getMissingTitles({ style: 'Important', titleUr: ' ', bigEn: '13 lakh' })).toEqual(['titleUr', 'titleEn']);
    expect(getMissingTitles({ style: 'Popup', titleUr: 'اعلان' })).toEqual(['titleEn']);
  });

  it('has fields of its own that the other styles do not have', () => {
    const names = (style: string) => getFieldsOf(getResourceConfig('announcements')!.fields, { style }).map(({ name }) => name);
    const simple = ['style', 'active', 'startDate', 'endDate', 'titleEn', 'titleUr', 'textEn', 'textUr', 'amount', 'buttonLink', 'buttonEn', 'buttonUr'];
    expect([names('Banner'), names('Popup')]).toEqual([simple, simple]);
    expect(names('Important')).toEqual(expect.arrayContaining(NOTICE_PARTS.flatMap(({ name }) => [`${name}Ur`, `${name}En`])));
    expect(names('Important')).not.toContain('amount');
  });
});

it('a message to a phone runs in the direction of its own words', async () => {
  const listeners: Record<string, (event: unknown) => void> = {};
  const showNotification = vi.fn(async (_title: string, _options: { dir: string; lang: string }) => undefined);
  const self = { location: { href: 'https://site.test/sw.js?language=en', origin: 'https://site.test' }, registration: { showNotification }, addEventListener: (name: string, listener: (event: unknown) => void) => { listeners[name] = listener; } };
  vm.runInNewContext(readFileSync('public/sw.js', 'utf8'), { self, URL });
  const push = (message: object) => listeners.push({ data: { json: () => message }, waitUntil: () => undefined });
  push({ title: 'مسجد کا حق ادا کیجیے!', body: '13 لاکھ روپے', language: 'en' });
  push({ title: 'Prayer times', body: 'Asr 5:00 PM', language: 'ur' });
  push({ title: '13!', language: 'ur' });
  expect(showNotification.mock.calls.map(([, { dir, lang }]) => [dir, lang])).toEqual([['rtl', 'ur'], ['ltr', 'en'], ['rtl', 'ur']]);
});
