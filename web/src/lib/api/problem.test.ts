import { describe, expect, it } from 'vitest';

import en from '@/i18n/messages/en.json';

import { asProblem, problemMessage } from './problem';

const messages = en.problems;

describe('problemMessage', () => {
  it('translates every business code', () => {
    for (const code of ['own_content', 'stale_version', 'already_reported', 'blocked', 'incomplete', 'invalid'] as const) {
      expect(problemMessage({ code }, 409, messages)).toBe(messages[code]);
    }
  });

  it('adds the reason to a ban', () => {
    expect(problemMessage({ code: 'banned', reason: 'Spam.' }, 403, messages)).toBe(`${messages.banned} Spam.`);
    expect(problemMessage({ code: 'banned' }, 403, messages)).toBe(messages.banned);
  });

  it('falls back on the status', () => {
    expect(problemMessage({}, 401, messages)).toBe(messages.signIn);
    expect(problemMessage({}, 403, messages)).toBe(messages.forbidden);
    expect(problemMessage({}, 404, messages)).toBe(messages.notFound);
    expect(problemMessage({ retryAfterSeconds: 61 }, 429, messages)).toBe(messages.rateLimited.replace('{minutes}', '2'));
    expect(problemMessage({ code: 'something_new' }, 500, messages)).toBe(messages.unexpected);
    expect(problemMessage(asProblem(undefined), undefined, messages)).toBe(messages.unexpected);
  });
});
