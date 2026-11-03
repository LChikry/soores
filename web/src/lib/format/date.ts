/** "Oct 9, 2026" in English. Always in UTC so every server and browser agree. */
export function formatAbsoluteDate(isoDate: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(isoDate),
  );
}

/**
 * "7d ago" in English: the largest unit that fits (minutes under an hour,
 * hours under a day, days under 30 days, then months, then years).
 */
export function formatRelativeTime(
  isoDate: string,
  now: number,
  locale: string,
  style: Intl.RelativeTimeFormatStyle,
): string {
  const format = new Intl.RelativeTimeFormat(locale, { style });
  const minutes = Math.max(0, now - Date.parse(isoDate)) / 60_000;
  const hours = minutes / 60;
  const days = hours / 24;

  if (hours < 1) return format.format(-Math.max(1, Math.floor(minutes)), 'minute');
  if (days < 1) return format.format(-Math.floor(hours), 'hour');
  if (days < 30) return format.format(-Math.floor(days), 'day');
  if (days < 365) return format.format(-Math.floor(days / 30), 'month');
  return format.format(-Math.floor(days / 365), 'year');
}

/** The `time.relativeStyle` message as a valid style ("narrow" if it is anything else). */
export function toRelativeTimeStyle(value: string): Intl.RelativeTimeFormatStyle {
  return value === 'long' || value === 'short' ? value : 'narrow';
}
