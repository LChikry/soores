import { describe, expect, it } from 'vitest';

import en from '@/i18n/messages/en.json';

import { formatDuration } from './duration';

const resource = (resourceType: 'tutorial' | 'article', estimatedDurationSeconds: number) => ({
  type: 'resource' as const,
  resourceType,
  estimatedDurationSeconds,
});

describe('formatDuration', () => {
  it('shows a clock for media you watch', () => {
    expect(formatDuration(resource('tutorial', 830), en.duration, 'en')).toBe('13:50');
    expect(formatDuration(resource('tutorial', 4680), en.duration, 'en')).toBe('1:18:00');
  });

  it('shows reading time for media you read, rounded before switching to hours', () => {
    expect(formatDuration(resource('article', 300), en.duration, 'en')).toBe('5 min');
    expect(formatDuration(resource('article', 3590), en.duration, 'en')).toBe('1h');
  });

  it('shows days, hours and minutes for paths, leaving out zero units', () => {
    const path = { type: 'path' as const, resourceType: null, estimatedDurationSeconds: 169_500 };
    expect(formatDuration(path, en.duration, 'en')).toBe('1d 23h 5m');
  });
});
