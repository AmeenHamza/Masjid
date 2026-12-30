/** A Receipt No. as people type it: any case, spaces, dashes, leading zeros and Urdu or Arabic digits. */
export type ReceiptNumber = { letters: string; number: string };

const toLatinDigits = (text: string) =>
  text
    .replace(/[\u06F0-\u06F9]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));

/** "SR-000012" becomes { letters: "sr", number: "12" }. Null when there is no letter or digit. */
export function parseReceiptNumber(value: unknown): ReceiptNumber | null {
  const text = toLatinDigits(String(value ?? '')).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  if (!text) return null;
  const match = /^(.*?)0*(\d+)$/u.exec(text);
  return match ? { letters: match[1], number: match[2] } : { letters: text, number: '' };
}

/** A search for the number alone finds every record with that number, whatever letters come before it. */
export function matchesReceiptNumber(saved: unknown, searched: ReceiptNumber) {
  const parsed = parseReceiptNumber(saved);
  if (!parsed || parsed.number !== searched.number) return false;
  return searched.letters === '' || parsed.letters === searched.letters;
}
