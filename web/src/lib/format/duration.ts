import type { Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';

import { formatFullNumber } from './number';

type DurationMessages = Messages['duration'];

/**
 * The API estimates durations in whole minutes, so no clock ("13:50"): it would claim seconds we don't know.
 * Under an hour: "19 min". Otherwise days, hours and minutes, leaving out zero units: "4h 26m", "1d 2h".
 */
export function formatDuration(minutes: number, messages: DurationMessages, locale: string): string {
  const total = Math.max(1, Math.round(minutes));
  if (total < 60) return interpolate(messages.minutesRead, { value: formatFullNumber(total, locale) });

  const format = (value: number) => formatFullNumber(value, locale);
  const days = Math.floor(total / 1_440);
  const hours = Math.floor((total % 1_440) / 60);
  const rest = total % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(interpolate(messages.days, { value: format(days) }));
  if (hours > 0) parts.push(interpolate(messages.hours, { value: format(hours) }));
  if (rest > 0) parts.push(interpolate(messages.minutes, { value: format(rest) }));
  return parts.join(' ');
}
