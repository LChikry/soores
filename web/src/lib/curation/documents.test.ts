import { describe, expect, it } from 'vitest';

import type { GuideResponse, PathResponse } from '@/lib/api/generated';

import {
  guideFromResponse,
  guideToDocument,
  itemErrors,
  move,
  moveItem,
  pathFromResponse,
  pathToDocument,
  stepItem,
  thumbnailChoices,
  type Section,
} from './documents';

const resource = (id: string, resourceType = 'course') => ({
  id,
  title: `R ${id}`,
  resourceType,
  host: 'example.com',
  thumbnailUrl: `https://example.com/${id}.jpg`,
  durationMinutes: 30,
  removed: false,
});

const guide: GuideResponse = {
  id: 'G1',
  status: 'DRAFT',
  version: 3,
  title: 'Linear algebra',
  description: '',
  bodyMd: '## Exercises',
  subjectId: 'S1',
  entryLevel: 'BEGINNER',
  exitLevel: 'INTERMEDIATE',
  materialPurpose: 'BREADTH',
  prerequisites: [{ id: 'P1', type: 'PATH', title: 'Basics', removed: false }],
  mainResource: resource('R1'),
  mainAnnotation: { kind: 'ITEM_RANGE', fromItem: 1, toItem: 10 },
  supplements: [{ resource: resource('R2', 'article'), annotation: { kind: 'SECTIONS', sections: [' Intro '], note: '  ' } }],
  aggregates: { hosts: [], languages: [], providers: [], resourceTypes: [] },
  visible: false,
  createdAt: '2026-11-01T00:00:00Z',
  updatedAt: '2026-11-01T00:00:00Z',
};

describe('guides', () => {
  it('round-trips a guide into the document the API takes', () => {
    const draft = guideFromResponse(guide);
    expect(draft.main?.item).toMatchObject({ type: 'RESOURCE', id: 'R1', resourceType: 'course' });
    expect(guideToDocument(draft, guide.version)).toEqual({
      version: 3,
      title: 'Linear algebra',
      description: undefined,
      subjectId: 'S1',
      entryLevel: 'BEGINNER',
      exitLevel: 'INTERMEDIATE',
      materialPurpose: 'BREADTH',
      prerequisites: [{ type: 'PATH', id: 'P1' }],
      thumbnailResourceId: undefined,
      bodyMd: '## Exercises',
      mainResourceId: 'R1',
      mainAnnotation: { kind: 'ITEM_RANGE', fromItem: 1, toItem: 10, note: undefined },
      supplements: [{ resourceId: 'R2', annotation: { kind: 'SECTIONS', sections: ['Intro'], note: undefined } }],
    });
  });

  it('sends nothing for an empty body', () => {
    expect(guideToDocument({ ...guideFromResponse(guide), bodyMd: '  \n' }, 1).bodyMd).toBeUndefined();
  });

  it('offers the resources with a thumbnail, once each', () => {
    const draft = guideFromResponse(guide);
    draft.supplements.push({ ...draft.supplements[0]! });
    expect(thumbnailChoices(draft).map((item) => item.id)).toEqual(['R1', 'R2']);
  });
});

const path: PathResponse = {
  id: 'P1',
  status: 'PUBLISHED',
  version: 1,
  title: 'Roadmap',
  prerequisites: [],
  sections: [
    {
      id: 'S1',
      title: 'Basics',
      items: [
        { id: 'I1', type: 'RESOURCE', removed: false, resource: resource('R1', 'podcast'), annotation: { kind: 'TIME_RANGE', startSeconds: 60 } },
        { id: 'I2', type: 'GUIDE', removed: false, guide: { id: 'G1', title: 'A guide', removed: false, itemCount: 2 }, annotation: { note: 'Do this' } },
      ],
    },
    { id: 'S2', items: [{ id: 'I3', type: 'RESOURCE', removed: true }] },
  ],
  aggregates: { hosts: [], languages: [], providers: [], resourceTypes: [] },
  visible: true,
  createdAt: '2026-11-01T00:00:00Z',
  updatedAt: '2026-11-01T00:00:00Z',
};

describe('paths', () => {
  it('maps sections and items both ways', () => {
    const draft = pathFromResponse(path);
    expect(draft.sections[0]!.items.map((e) => e.item.type)).toEqual(['RESOURCE', 'GUIDE']);
    expect(draft.sections[1]!.items[0]!.item).toEqual({ type: 'RESOURCE', id: 'I3', removed: true });
    const document = pathToDocument(draft, 1);
    expect(document.sections).toEqual([
      {
        title: 'Basics',
        description: undefined,
        items: [
          { type: 'RESOURCE', refId: 'R1', annotation: { kind: 'TIME_RANGE', startSeconds: 60, endSeconds: undefined, note: undefined } },
          { type: 'GUIDE', refId: 'G1', annotation: { note: 'Do this' } },
        ],
      },
      { title: undefined, description: undefined, items: [{ type: 'RESOURCE', refId: 'I3', annotation: undefined }] },
    ]);
  });

  it('keeps only the note on a guide item', () => {
    const draft = pathFromResponse(path);
    draft.sections[0]!.items[1]!.annotation = { kind: 'SECTIONS', sections: ['x'], note: 'Only this' };
    expect(pathToDocument(draft, 1).sections![0]!.items![1]!.annotation).toEqual({ note: 'Only this' });
  });
});

describe('reordering', () => {
  it('moves within a list', () => {
    expect(move(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
    expect(move(['a', 'b', 'c'], 2, -2)).toEqual(['c', 'a', 'b']);
    expect(move(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
  });

  const sections = (): Section[] => [
    { key: 's1', title: '', description: '', items: ['a', 'b'].map((id) => ({ key: id, item: { type: 'RESOURCE', id, removed: false } })) },
    { key: 's2', title: '', description: '', items: [{ key: 'c', item: { type: 'RESOURCE', id: 'c', removed: false } }] },
  ];
  const ids = (list: Section[]) => list.map((s) => s.items.map((e) => e.item.id));

  it('moves items across sections', () => {
    expect(ids(moveItem(sections(), { section: 0, index: 1 }, { section: 1, index: 0 }))).toEqual([['a'], ['b', 'c']]);
    expect(ids(moveItem(sections(), { section: 1, index: 0 }, { section: 0, index: 1 }))).toEqual([['a', 'c', 'b'], []]);
    expect(ids(moveItem(sections(), { section: 0, index: 0 }, { section: 0, index: 9 }))).toEqual([['b', 'a'], ['c']]);
  });

  it('steps with the keyboard, crossing section edges', () => {
    const list = sections();
    expect(stepItem(list, { section: 0, index: 0 }, 1)).toEqual({ section: 0, index: 1 });
    expect(stepItem(list, { section: 0, index: 1 }, 1)).toEqual({ section: 1, index: 0 });
    expect(stepItem(list, { section: 1, index: 0 }, -1)).toEqual({ section: 0, index: 2 });
    expect(stepItem(list, { section: 0, index: 0 }, -1)).toBeNull();
    expect(stepItem(list, { section: 1, index: 0 }, 1)).toBeNull();
  });
});

describe('itemErrors', () => {
  it('picks the errors of one item', () => {
    const errors = {
      'sections[0].items[1].annotation.kind': 'bad kind',
      'sections[0].items[1].refId': 'was removed',
      'sections[0].items[10].refId': 'other',
      title: 'is required',
    };
    expect(itemErrors(errors, 'sections[0].items[1]')).toEqual({ kind: 'bad kind', _item: 'was removed' });
    expect(itemErrors({ 'mainAnnotation.endSeconds': 'x' }, 'main')).toEqual({});
  });
});
