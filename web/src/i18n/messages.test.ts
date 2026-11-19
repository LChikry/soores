import { describe, expect, it } from 'vitest';

import ar from './messages/ar.json';
import en from './messages/en.json';
import fr from './messages/fr.json';

/** Every key path of a messages object: "card.netVotes", "level.0"… */
function keys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) => keys(child, prefix ? `${prefix}.${key}` : key));
}

/** The {placeholders} of every message, so a translation can't drop one. */
function placeholders(messages: unknown): Record<string, string> {
  const result: Record<string, string> = {};
  const walk = (value: unknown, path: string) => {
    if (typeof value === 'string') result[path] = (value.match(/\{\w+\}/g) ?? []).sort().join(',');
    else if (typeof value === 'object' && value !== null)
      for (const [key, child] of Object.entries(value)) walk(child, path ? `${path}.${key}` : key);
  };
  walk(messages, '');
  return result;
}

describe('messages', () => {
  it.each([
    ['fr', fr],
    ['ar', ar],
  ])('%s has the same keys and placeholders as en', (_, messages) => {
    expect(keys(messages).sort()).toEqual(keys(en).sort());
    expect(placeholders(messages)).toEqual(placeholders(en));
  });
});
