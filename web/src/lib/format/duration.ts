import type { Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';
import type { ContentCard, ResourceType } from '@/lib/api/types';

import { formatFullNumber } from './number';

type DurationMessages = Messages['duration'];

// Media you watch or listen to show a clock ("13:50"); media you read or do
// show minutes ("5 min"). Paths show days, hours and minutes ("1d 23h 5m").
const WATCH_OR_LISTEN: ReadonlySet<ResourceType> = new Set([
  'course',
  'playlist',
  'podcast',
  'panel talk',
  'tutorial',
]);

export function formatDuration(
  item: Pick<ContentCard, 'type' | 'resourceType' | 'estimatedDurationSeconds'>,
  messages: DurationMessages,
  locale: string,
): string {
  const seconds = Math.max(0, Math.round(item.estimatedDurationSeconds));

  if (item.type === 'path') return formatDaysHoursMinutes(seconds, messages, locale);
  if (item.resourceType && WATCH_OR_LISTEN.has(item.resourceType)) {
    return formatClock(seconds, locale);
  }
  return formatReadingTime(seconds, messages, locale);
}

/** 169500 → "1d 23h 5m", 7500 → "2h 5m". Zero units are left out. */
function formatDaysHoursMinutes(
  seconds: number,
  messages: DurationMessages,
  locale: string,
): string {
  const format = (value: number) => formatFullNumber(value, locale);
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3_600);
  const minutes = Math.floor((seconds % 3_600) / 60);

  const parts: string[] = [];
  if (days > 0) parts.push(interpolate(messages.days, { value: format(days) }));
  if (hours > 0) parts.push(interpolate(messages.hours, { value: format(hours) }));
  if (minutes > 0 || parts.length === 0) {
    parts.push(interpolate(messages.minutes, { value: format(minutes) }));
  }
  return parts.join(' ');
}

/** 830 → "13:50", 4680 → "1:18:00", 75600 → "21:00:00". */
function formatClock(seconds: number, locale: string): string {
  const plain = new Intl.NumberFormat(locale, { useGrouping: false });
  const twoDigits = new Intl.NumberFormat(locale, { useGrouping: false, minimumIntegerDigits: 2 });
  const hours = Math.floor(seconds / 3_600);
  const minutes = Math.floor((seconds % 3_600) / 60);
  const remainingSeconds = seconds % 60;

  return hours > 0
    ? `${plain.format(hours)}:${twoDigits.format(minutes)}:${twoDigits.format(remainingSeconds)}`
    : `${plain.format(minutes)}:${twoDigits.format(remainingSeconds)}`;
}

/** 300 → "5 min" under an hour; 5400 → "1h 30m" otherwise. */
function formatReadingTime(seconds: number, messages: DurationMessages, locale: string): string {
  // Round first, so 3590 s becomes "1h", not "60 min".
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes >= 60) return formatDaysHoursMinutes(minutes * 60, messages, locale);

  return interpolate(messages.minutesRead, { value: formatFullNumber(minutes, locale) });
}
