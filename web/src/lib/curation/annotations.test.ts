import { describe, expect, it } from 'vitest';

import { cleanAnnotation, effectiveSeconds, formatClock, kindsFor, parseClock, validateAnnotation } from './annotations';

describe('kindsFor', () => {
  it('lists the kinds a resource type allows', () => {
    expect(kindsFor('podcast')).toEqual(['TIME_RANGE']);
    expect(kindsFor('course')).toEqual(['ITEM_RANGE']);
    expect(kindsFor('tutorial')).toEqual(['TIME_RANGE', 'SECTIONS']);
    expect(kindsFor('Article')).toEqual(['SECTIONS']);
    expect(kindsFor(undefined)).toEqual([]);
    expect(kindsFor('unknown')).toEqual([]);
  });
});

describe('parseClock', () => {
  it('reads seconds, m:ss and h:mm:ss', () => {
    expect(parseClock('90')).toBe(90);
    expect(parseClock('12:30')).toBe(750);
    expect(parseClock('1:02:03')).toBe(3723);
    expect(parseClock(' 0:05 ')).toBe(5);
  });

  it('treats an empty field as an open end', () => {
    expect(parseClock('')).toBeUndefined();
    expect(parseClock('   ')).toBeUndefined();
  });

  it('refuses anything else', () => {
    expect(parseClock('1:60')).toBeNull();
    expect(parseClock('abc')).toBeNull();
    expect(parseClock('1:2:3:4')).toBeNull();
    expect(parseClock('-5')).toBeNull();
    expect(parseClock('1.5')).toBeNull();
  });
});

describe('formatClock', () => {
  it('writes what parseClock reads', () => {
    expect(formatClock(3723)).toBe('1:02:03');
    expect(formatClock(750)).toBe('12:30');
    expect(formatClock(5)).toBe('0:05');
    for (const seconds of [0, 59, 60, 3599, 3600, 86_399]) expect(parseClock(formatClock(seconds))).toBe(seconds);
  });
});

describe('validateAnnotation', () => {
  const resource = (resourceType: string) => ({ kind: 'resource' as const, resourceType });

  it('accepts an empty annotation and a note alone', () => {
    expect(validateAnnotation(undefined, resource('course'))).toEqual({});
    expect(validateAnnotation({ note: 'Watch this first.' }, resource('course'))).toEqual({});
  });

  it('refuses a kind the resource type does not allow', () => {
    expect(validateAnnotation({ kind: 'TIME_RANGE' }, resource('article'))).toEqual({ kind: 'kindNotAllowed' });
  });

  it('checks a time range', () => {
    expect(validateAnnotation({ kind: 'TIME_RANGE', startSeconds: 60 }, resource('podcast'))).toEqual({});
    expect(validateAnnotation({ kind: 'TIME_RANGE', startSeconds: 60, endSeconds: 60 }, resource('podcast'))).toEqual({
      endSeconds: 'endBeforeStart',
    });
  });

  it('checks an item range', () => {
    expect(validateAnnotation({ kind: 'ITEM_RANGE', fromItem: 3 }, resource('playlist'))).toEqual({ fromItem: 'rangeIncomplete' });
    expect(validateAnnotation({ kind: 'ITEM_RANGE', fromItem: 7, toItem: 3 }, resource('course'))).toEqual({ toItem: 'toBeforeFrom' });
    expect(validateAnnotation({ kind: 'ITEM_RANGE', fromItem: 3, toItem: 3 }, resource('course'))).toEqual({});
  });

  it('checks sections', () => {
    expect(validateAnnotation({ kind: 'SECTIONS', sections: [] }, resource('article'))).toEqual({ sections: 'sectionsEmpty' });
    expect(validateAnnotation({ kind: 'SECTIONS', sections: ['Intro', ' '] }, resource('article'))).toEqual({ sections: 'sectionsEmpty' });
    const many = Array.from({ length: 21 }, (_, i) => `Part ${i}`);
    expect(validateAnnotation({ kind: 'SECTIONS', sections: many }, resource('article'))).toEqual({ sections: 'tooManySections' });
  });

  it('allows only a note on a guide', () => {
    expect(validateAnnotation({ note: 'Do this one first' }, { kind: 'guide' })).toEqual({});
    expect(validateAnnotation({ kind: 'SECTIONS', sections: ['x'] }, { kind: 'guide' })).toEqual({ kind: 'guideNoteOnly' });
  });

  it('limits the note', () => {
    expect(validateAnnotation({ note: 'x'.repeat(501) }, resource('course'))).toEqual({ note: 'noteTooLong' });
  });
});

describe('cleanAnnotation', () => {
  it('keeps only the fields of the chosen kind', () => {
    expect(cleanAnnotation({ kind: 'ITEM_RANGE', fromItem: 1, toItem: 2, startSeconds: 5, sections: ['x'] })).toEqual({
      kind: 'ITEM_RANGE',
      fromItem: 1,
      toItem: 2,
      note: undefined,
    });
  });

  it('drops an empty annotation', () => {
    expect(cleanAnnotation({ note: '  ' })).toBeUndefined();
    expect(cleanAnnotation(undefined)).toBeUndefined();
  });
});

describe('effectiveSeconds', () => {
  it('needs both ends', () => {
    expect(effectiveSeconds({ kind: 'TIME_RANGE', startSeconds: 750, endSeconds: 2460 })).toBe(1710);
    expect(effectiveSeconds({ kind: 'TIME_RANGE', startSeconds: 750 })).toBeUndefined();
    expect(effectiveSeconds({ kind: 'ITEM_RANGE', fromItem: 1, toItem: 2 })).toBeUndefined();
  });
});
