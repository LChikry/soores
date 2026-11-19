import { describe, expect, it } from 'vitest';

import en from '@/i18n/messages/en.json';

import { localizeFieldErrors } from './fieldErrors';

const m = en.builder.fields;

describe('localizeFieldErrors', () => {
  it('puts detail fields next to their field and in the summary', () => {
    const { fields, summary } = localizeFieldErrors({ title: 'is required to publish', bodyMd: 'is required' }, m);
    expect(fields).toEqual({ title: m.title, bodyMd: m.bodyMd });
    expect(summary).toEqual([m.title, m.bodyMd]);
  });

  it('numbers empty sections from 1 and merges repeated messages', () => {
    const { summary } = localizeFieldErrors(
      { 'sections[1]': "a section can't be empty", 'sections[0].items[0].refId': 'was removed', 'sections[2].items[1].refId': 'was removed' },
      m,
    );
    expect(summary).toEqual(['Section 2 is empty.', m.removedItem]);
  });

  it('flags prerequisites and anything unknown', () => {
    const { fields, summary } = localizeFieldErrors({ 'prerequisites[0]': 'gone', weird: 'x' }, m);
    expect(fields.prerequisites).toBe(m.prerequisites);
    expect(summary).toEqual([m.prerequisites, m.other]);
  });
});
