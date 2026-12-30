// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from '../../messages/en.json';
import ur from '../../messages/ur.json';
import { RecordForm } from '@/features/admin/components/record-form';
import { getNewRecordDefaults, type AdminRecord } from '@/features/admin/record';
import { getResourceConfig } from '@/features/admin/resource-config';
import { CONTENT_FIELDS } from '@/features/home-content/parts';
import type { readUploadAnswer } from '@/features/uploads/send-file';

type Answer = ReturnType<typeof readUploadAnswer>;
/** The upload that is on its way; the test decides when and how it ends. */
const upload = vi.hoisted(() => ({ progress: (_percent: number) => undefined as void, end: (_answer: unknown) => undefined as void }));
vi.mock('@/features/uploads/prepare-file', () => ({ prepareFile: async (file: File) => ({ file }) }));
vi.mock('@/features/uploads/send-file', () => ({
  sendFile: (_file: Blob, _kind: string, onProgress: (percent: number) => void) => new Promise((resolve) => Object.assign(upload, { progress: onProgress, end: resolve }))
}));

const NEW = 'https://res.cloudinary.com/demo/image/upload/v2/new.jpg';
const OLD = 'https://res.cloudinary.com/demo/image/upload/v1/old.jpg';
const field = (key: string) => getResourceConfig(key)!.fields;
const SECTIONS = {
  gallery: { name: 'url', fields: field('gallery'), record: { ...getNewRecordDefaults('gallery'), title: 'A' } },
  projects: { name: 'imageUrl', fields: field('projects'), record: { ...getNewRecordDefaults('projects'), title: 'A', description: 'B' } },
  'hero-slides': { name: 'imageUrl', fields: field('hero-slides'), record: { ...getNewRecordDefaults('hero-slides'), title: 'A' } },
  'home-content': { name: 'imageUrl', fields: CONTENT_FIELDS.madrasa, record: {} }
} as const;
type Section = keyof typeof SECTIONS;
const REQUIRED: Section[] = ['gallery', 'hero-slides'];

let root: Root;
let page: HTMLElement;
const onSave = vi.fn(async (_values: AdminRecord) => null);

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  onSave.mockClear();
  page = document.body.appendChild(document.createElement('div'));
  root = createRoot(page);
});
afterEach(async () => {
  await act(async () => root.unmount());
  page.remove();
  vi.unstubAllGlobals();
});

async function open(section: Section, address = '', locale: 'en' | 'ur' = 'en') {
  const { name, fields, record } = SECTIONS[section];
  await act(async () => root.render(
    <NextIntlClientProvider locale={locale} messages={locale === 'en' ? en : ur} timeZone="Asia/Karachi">
      <RecordForm fields={fields} record={{ ...record, [name]: address }} onSave={onSave} />
    </NextIntlClientProvider>
  ));
}
async function choose() {
  const input = page.querySelector<HTMLInputElement>('input[type=file]')!;
  Object.defineProperty(input, 'files', { configurable: true, value: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] });
  await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
}
/** All bytes are sent, then the server answers. */
async function finish(answer: Answer) {
  await act(async () => upload.progress(100));
  await act(async () => upload.end(answer));
}
const save = () => act(async () => { page.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
const press = (label: string) => act(async () => { [...page.querySelectorAll('button')].find((button) => button.textContent === label)!.click(); });
const problems = () => [...page.querySelectorAll('[role=alert]')].map((element) => element.textContent);
const isMarked = () => Boolean(page.querySelector('fieldset .border-danger, fieldset [aria-invalid=true]'));

async function expectReadyWith(section: Section, address: string) {
  expect(problems()).toEqual([]);
  expect(isMarked()).toBe(false);
  expect(page.querySelector('[role=progressbar]')).toBeNull();
  await save();
  expect(onSave).toHaveBeenCalledTimes(1);
  expect(onSave.mock.calls[0][0]).toMatchObject({ [SECTIONS[section].name]: address });
}

describe.each(Object.keys(SECTIONS) as Section[])('the picture of %s', (section) => {
  it('can be replaced and saved at once', async () => {
    await open(section, OLD);
    await choose();
    await finish({ url: NEW });
    await expectReadyWith(section, NEW);
  });

  it('can be added to a new record, also after saving without it was tried', async () => {
    await open(section);
    if (REQUIRED.includes(section)) {
      await save();
      expect(problems()).toEqual([en.admin.fieldRequired]);
    }
    await choose();
    await finish({ url: NEW });
    await expectReadyWith(section, NEW);
  });

  it('is not saved during an upload, and the message goes away by itself', async () => {
    await open(section, OLD);
    await choose();
    await act(async () => upload.progress(40));
    await save();
    expect(onSave).not.toHaveBeenCalled();
    expect(problems()).toEqual([en.media.waitForUpload]);
    await finish({ url: NEW });
    await expectReadyWith(section, NEW);
  });

  it('keeps the old one when the upload fails after saving was tried', async () => {
    await open(section, OLD);
    await choose();
    await save();
    await finish({ problem: 'failed' });
    expect(problems()).toEqual([en.media.failed]);
    await save();
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({ [SECTIONS[section].name]: OLD });
  });

  it('can be uploaded again after a failure', async () => {
    await open(section);
    await choose();
    await finish({ problem: 'offline' });
    expect(problems()).toEqual([en.media.offline]);
    await choose();
    expect(problems()).toEqual([]);
    await finish({ url: NEW });
    await expectReadyWith(section, NEW);
  });

  it('can be removed and replaced', async () => {
    await open(section, OLD);
    await press(en.media.remove);
    await choose();
    await finish({ url: NEW });
    await expectReadyWith(section, NEW);
  });
});

it('says all this in Urdu too', async () => {
  await open('gallery', OLD, 'ur');
  await choose();
  await save();
  expect(problems()).toEqual([ur.media.waitForUpload]);
  await finish({ url: NEW });
  await expectReadyWith('gallery', NEW);
});

it('forgets the message about a failed file when the picture is removed', async () => {
  await open('projects', OLD);
  await choose();
  await finish({ problem: 'failed' });
  await press(en.media.remove);
  expect(problems()).toEqual([]);
});
