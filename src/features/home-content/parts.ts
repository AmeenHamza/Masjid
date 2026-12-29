import type { FieldConfig } from '@/features/admin/resource-config';

/** What an admin writes for the Home page. Each part is one document. */
export const CONTENT_PARTS = ['islamic-date', 'madrasa', 'history', 'services', 'visit'] as const;
/** Only a super admin may see the form of this part or change it. */
export const DONATE_PART = 'donate';

export type ContentPart = (typeof CONTENT_PARTS)[number] | typeof DONATE_PART;
export type ContentValues = Record<string, string | number | undefined>;

export const isContentPart = (value: string): value is ContentPart => value === DONATE_PART || (CONTENT_PARTS as readonly string[]).includes(value);

export const SERVICES = ['prayers', 'madrasa', 'nikah', 'gatherings'] as const;
export type Service = (typeof SERVICES)[number];

/** The steps of the timeline under "Our masjid". */
export const EVENTS = [1, 2, 3, 4, 5, 6] as const;

const field = (type: FieldConfig['type']) => (name: string, label: string, extra: Partial<FieldConfig> = {}): FieldConfig => ({ name, label, type, ...extra });
const text = field('text');
const longText = field('textarea');
const picture = field('media-upload');

const SERVICE_NAMES: Record<Service, string> = { prayers: 'Prayers', madrasa: 'Madrasa', nikah: 'Nikah', gatherings: 'Gatherings' };

/** The forms of the admin panel. The labels are English; `fields.<name>` holds the Urdu ones. */
export const CONTENT_FIELDS: Record<Exclude<ContentPart, 'islamic-date'>, FieldConfig[]> = {
  madrasa: [
    longText('textEn', 'Text in English'),
    longText('textUr', 'Text in Urdu'),
    picture('imageUrl', 'Picture', { accept: 'image/*' }),
    field('url')('linkUrl', 'Link', { isWide: true })
  ],
  history: [
    longText('textEn', 'Text in English'),
    longText('textUr', 'Text in Urdu'),
    picture('imageUrl', 'Picture of the foundation stone', { accept: 'image/*' }),
    ...EVENTS.flatMap((number) => [
      text(`event${number}Year`, `Timeline ${number}: year`, { isWide: true }),
      text(`event${number}En`, `Timeline ${number}: what happened, in English`),
      text(`event${number}Ur`, `Timeline ${number}: what happened, in Urdu`)
    ])
  ],
  services: SERVICES.flatMap((service) => [
    longText(`${service}En`, `${SERVICE_NAMES[service]} in English`),
    longText(`${service}Ur`, `${SERVICE_NAMES[service]} in Urdu`)
  ]),
  visit: [field('url')('mapUrl', 'Google Maps link of the masjid', { isWide: true })],
  donate: [
    text('bankName', 'Bank name'),
    text('bankTitle', 'Name on the bank account'),
    text('bankAccount', 'Bank account number'),
    text('bankIban', 'IBAN'),
    text('easypaisaTitle', 'Name on the Easypaisa account'),
    text('easypaisaNumber', 'Easypaisa number'),
    text('jazzcashTitle', 'Name on the JazzCash account'),
    text('jazzcashNumber', 'JazzCash number'),
    longText('noteEn', 'Note in English'),
    longText('noteUr', 'Note in Urdu')
  ]
};
