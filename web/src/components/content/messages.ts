import type { Messages } from '@/i18n/dictionaries';

/** The strings a content card and the feed show: what the server passes to these Client Components. */
export type CardMessages = Pick<Messages, 'card' | 'contentType' | 'resourceType' | 'level' | 'duration' | 'time' | 'feed'>;

export function pickCardMessages(dict: Messages): CardMessages {
  const { card, contentType, resourceType, level, duration, time, feed } = dict;
  return { card, contentType, resourceType, level, duration, time, feed };
}
