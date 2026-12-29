import { readValue } from '@/features/home-content/read-text';
import type { ContentValues } from '@/features/home-content/parts';

export type AccountNumber = { kind: 'accountNumber' | 'iban' | 'mobileNumber'; value: string };
export type DonationMethod = { key: 'bank' | 'easypaisa' | 'jazzcash'; bankName: string; owner: string; numbers: AccountNumber[] };

/** The ways to donate that have a number, in a fixed order. */
export function listDonationMethods(values: ContentValues): DonationMethod[] {
  const read = (name: string) => readValue(values, name);
  const methods: DonationMethod[] = [
    { key: 'bank', bankName: read('bankName'), owner: read('bankTitle'), numbers: [{ kind: 'accountNumber', value: read('bankAccount') }, { kind: 'iban', value: read('bankIban') }] },
    { key: 'easypaisa', bankName: '', owner: read('easypaisaTitle'), numbers: [{ kind: 'mobileNumber', value: read('easypaisaNumber') }] },
    { key: 'jazzcash', bankName: '', owner: read('jazzcashTitle'), numbers: [{ kind: 'mobileNumber', value: read('jazzcashNumber') }] }
  ];
  return methods.map((method) => ({ ...method, numbers: method.numbers.filter(({ value }) => value) })).filter((method) => method.numbers.length);
}

/** Groups of four are easier to compare with a bank app; only the real number is copied. */
export const groupNumber = ({ kind, value }: AccountNumber) => (/^[A-Z]*\d+[A-Z\d]*$/.test(value) ? value.replace(kind === 'mobileNumber' ? /^(\d{4})(?=\d)/ : /(.{4})(?=.)/g, '$1 ') : value);
