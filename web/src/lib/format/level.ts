import type { Messages } from '@/i18n/dictionaries';
import type { EntryLevel } from '@/lib/api/types';

// The API names levels (NEWCOMER…EXPERT); the messages files number them, 0 to 4 (the course level scale).
const ranks: Record<EntryLevel, 0 | 1 | 2 | 3 | 4> = {
  NEWCOMER: 0,
  BEGINNER: 1,
  INTERMEDIATE: 2,
  COMPETENT: 3,
  EXPERT: 4,
};

export function levelRank(level: EntryLevel): 0 | 1 | 2 | 3 | 4 {
  return ranks[level];
}

/** "Beginner" in the interface language. */
export function levelLabel(level: EntryLevel, messages: Messages['level']): string {
  return messages[`${levelRank(level)}`];
}
