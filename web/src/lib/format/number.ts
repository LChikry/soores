/** 395 → "395", 37000 → "37K", 12400 → "12.4K" (in English). */
export function formatCompactNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(
    value,
  );
}

/** 37000 → "37,000" (in English). Counts, and screen reader labels where precision beats brevity. */
export function formatFullNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(locale).format(value);
}
