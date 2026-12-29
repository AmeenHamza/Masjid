import { z } from 'zod';
import { fileAddress } from '@/features/admin/validators';
import { EVENTS, SERVICES, type ContentPart } from '@/features/home-content/parts';
import { MAX_HIJRI_OFFSET } from '@/lib/calculations';

const words = (max: number) => z.string().trim().max(max).optional();
const address = fileAddress.optional().or(z.literal(''));

/** Numbers are copied by visitors, so they are stored without the spaces and dashes people type. */
const digits = (pattern: RegExp) => z.string().transform((value) => value.replace(/[\s-]/g, '').toUpperCase()).refine((value) => !value || pattern.test(value), 'Please check this number.').optional();
const mobileNumber = digits(/^03\d{9}$/);

/** The two check digits of an IBAN find almost every typing mistake. */
export function isValidIban(iban: string) {
  if (!/^PK\d{2}[A-Z]{4}\d{16}$/.test(iban)) return false;
  const moved = (iban.slice(4) + iban.slice(0, 4)).replace(/[A-Z]/g, (letter) => String(letter.charCodeAt(0) - 55));
  return [...moved].reduce((rest, digit) => (rest * 10 + Number(digit)) % 97, 0) === 1;
}

const donateSchema = z.object({
  bankName: words(80),
  bankTitle: words(120),
  bankAccount: digits(/^\d{8,20}$/),
  bankIban: digits(/^PK/).refine((value) => !value || isValidIban(value), 'Please check this IBAN.'),
  easypaisaTitle: words(120),
  easypaisaNumber: mobileNumber,
  jazzcashTitle: words(120),
  jazzcashNumber: mobileNumber,
  noteEn: words(500),
  noteUr: words(500)
}).superRefine((values, context) => {
  // A number without the name of its owner cannot be checked by the person who sends money.
  const need = (isNeeded: unknown, name: keyof typeof values) => {
    if (isNeeded && !values[name]) context.addIssue({ code: 'custom', path: [name], message: 'Needed together with the number.' });
  };
  need(values.bankAccount || values.bankIban, 'bankName');
  need(values.bankAccount || values.bankIban, 'bankTitle');
  need(values.easypaisaNumber, 'easypaisaTitle');
  need(values.jazzcashNumber, 'jazzcashTitle');
});

const eachOf = <Key extends string>(keys: readonly Key[], max: number) => Object.fromEntries(keys.map((key) => [key, words(max)])) as Record<Key, ReturnType<typeof words>>;

export const CONTENT_SCHEMAS = {
  'islamic-date': z.object({ hijriOffset: z.number().int().min(-MAX_HIJRI_OFFSET).max(MAX_HIJRI_OFFSET), hijriMonth: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) }),
  madrasa: z.object({ textEn: words(800), textUr: words(800), imageUrl: address, linkUrl: address }),
  history: z.object({
    textEn: words(1500),
    textUr: words(1500),
    imageUrl: address,
    ...eachOf(EVENTS.map((number) => `event${number}Year` as const), 20),
    ...eachOf(EVENTS.flatMap((number) => [`event${number}En`, `event${number}Ur`] as const), 160)
  }),
  services: z.object(eachOf(SERVICES.flatMap((service) => [`${service}En`, `${service}Ur`] as const), 300)),
  visit: z.object({ mapUrl: z.string().trim().refine((value) => /^https:\/\//i.test(value) && URL.canParse(value), 'Enter a full web address that starts with https://').optional().or(z.literal('')) }),
  donate: donateSchema
} satisfies Record<ContentPart, z.ZodTypeAny>;
