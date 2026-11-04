import { describe, expect, it } from 'vitest';

import en from '@/i18n/messages/en.json';

import { formatDuration } from './duration';

describe('formatDuration', () => {
  it('shows minutes under an hour', () => {
    expect(formatDuration(19, en.duration, 'en')).toBe('19 min');
    expect(formatDuration(0, en.duration, 'en')).toBe('1 min');
  });

  it('shows days, hours and minutes, leaving out zero units', () => {
    expect(formatDuration(266, en.duration, 'en')).toBe('4h 26m');
    expect(formatDuration(60, en.duration, 'en')).toBe('1h');
    expect(formatDuration(1_560, en.duration, 'en')).toBe('1d 2h');
  });
});
