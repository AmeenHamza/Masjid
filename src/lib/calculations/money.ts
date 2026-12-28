export function toAmount(value: unknown): number {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? amount : 0;
}

export function sumBy(records: readonly object[], key: string): number {
  return records.reduce<number>((sum, record) => sum + toAmount((record as Record<string, unknown>)[key]), 0);
}

export function sumAmounts(records: readonly object[]): number {
  return sumBy(records, 'amount');
}

export function formatCurrency(value: number, currency = 'PKR', locale: 'en' | 'ur' = 'en') {
  if (locale === 'ur') {
    const formattedNumber = new Intl.NumberFormat('ur-PK', {
      maximumFractionDigits: 0
    }).format(value);
    return `${formattedNumber} روپے`;
  }

  const formattedNumber = new Intl.NumberFormat('en-PK', {
    maximumFractionDigits: 0
  }).format(value);

  if (currency === 'PKR') {
    return `Rs ${formattedNumber}`;
  }

  return new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0
  }).format(value);
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat('en-PK').format(value);
}
