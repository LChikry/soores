import { describe, expect, it } from 'vitest';

import en from '@/i18n/messages/en.json';

import { levelRank } from './level';

describe('levelRank', () => {
  it('maps every API level to a message key', () => {
    expect(levelRank('NEWCOMER')).toBe(0);
    expect(levelRank('EXPERT')).toBe(4);
    for (const level of ['NEWCOMER', 'BEGINNER', 'INTERMEDIATE', 'COMPETENT', 'EXPERT'] as const) {
      expect(en.level[`${levelRank(level)}`]).toBeTruthy();
    }
  });
});
