import type { Messages } from '@/i18n/dictionaries';

/** The strings the shared community widgets show (votes, share, report, comments, moderator tools). */
export type CommunityMessages = Pick<Messages, 'community' | 'comments' | 'moderation' | 'problems' | 'time'>;

export function pickCommunityMessages(dict: Messages): CommunityMessages {
  const { community, comments, moderation, problems, time } = dict;
  return { community, comments, moderation, problems, time };
}

/** What a widget acts on: the API's upper-case content types. */
export type TargetType = 'RESOURCE' | 'GUIDE' | 'PATH';
