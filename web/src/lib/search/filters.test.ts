import { describe, expect, it } from 'vitest';

import {
  countFilters,
  effectiveSort,
  emptyFilters,
  filtersToApiQuery,
  filtersToSearchParams,
  hasCriteria,
  parseFilters,
  parseRanking,
  rankingHref,
  rankingToApiQuery,
  type SearchFilters,
} from './filters';

describe('parseFilters', () => {
  it('reads every filter from the URL', () => {
    const params = new URLSearchParams(
      'q=python&type=path&type=guide&subject=S1&entry=BEGINNER&exit=EXPERT&language=en&language=fr&rtype=course&host=youtube.com&provider=MIT&purpose=DEPTH&duration=medium&sort=score',
    );
    expect(parseFilters(params)).toEqual({
      q: 'python',
      types: ['path', 'guide'],
      subjectId: 'S1',
      entryLevel: 'BEGINNER',
      exitLevel: 'EXPERT',
      languages: ['en', 'fr'],
      resourceTypes: ['course'],
      hosts: ['youtube.com'],
      providers: ['MIT'],
      purpose: 'DEPTH',
      duration: 'medium',
      sort: 'score',
    });
  });

  it('reads Next.js searchParams objects too', () => {
    expect(parseFilters({ q: 'x', type: ['path', 'resource'], host: 'a.com' })).toMatchObject({
      q: 'x',
      types: ['path', 'resource'],
      hosts: ['a.com'],
    });
  });

  it('drops unknown and contradictory values', () => {
    const filters = parseFilters(new URLSearchParams('type=video&entry=GURU&sort=random&duration=forever&purpose=x'));
    expect(filters).toEqual({ ...emptyFilters, subjectId: undefined, entryLevel: undefined, exitLevel: undefined, purpose: undefined, duration: undefined, sort: undefined });
    expect(parseFilters(new URLSearchParams('entry=EXPERT&exit=BEGINNER')).exitLevel).toBeUndefined();
  });

  it('ignores relevance without words', () => {
    expect(parseFilters(new URLSearchParams('sort=relevance')).sort).toBeUndefined();
    expect(parseFilters(new URLSearchParams('q=a&sort=relevance')).sort).toBe('relevance');
  });

  it('removes duplicates and blanks', () => {
    expect(parseFilters(new URLSearchParams('host=a.com&host=a.com&host=%20')).hosts).toEqual(['a.com']);
  });
});

describe('filtersToSearchParams', () => {
  it('round-trips through parseFilters', () => {
    const filters: SearchFilters = {
      q: 'deep learning',
      types: ['resource'],
      subjectId: 'S1',
      entryLevel: 'NEWCOMER',
      exitLevel: 'COMPETENT',
      languages: ['ar'],
      resourceTypes: ['panel talk'],
      hosts: ['youtube.com', 'mit.edu'],
      providers: [],
      purpose: 'BREADTH',
      duration: 'veryLong',
      sort: 'longest',
    };
    expect(parseFilters(filtersToSearchParams(filters))).toEqual(filters);
  });

  it('leaves empty filters out', () => {
    expect(filtersToSearchParams(emptyFilters).toString()).toBe('');
    expect(filtersToSearchParams({ ...emptyFilters, q: ' rust ', types: ['path'] }).toString()).toBe('q=rust&type=path');
  });
});

describe('filtersToApiQuery', () => {
  it('maps ranges to minutes and lists to arrays', () => {
    expect(filtersToApiQuery({ ...emptyFilters, duration: 'medium', types: ['guide'] }, 24)).toMatchObject({
      type: ['guide'],
      durationMin: 60,
      durationMax: 300,
      sort: 'newest',
      limit: 24,
    });
    expect(filtersToApiQuery({ ...emptyFilters, duration: 'short' }, 24)).toMatchObject({ durationMin: undefined, durationMax: 60 });
    expect(filtersToApiQuery({ ...emptyFilters, duration: 'veryLong' }, 24)).toMatchObject({ durationMin: 1200, durationMax: undefined });
  });

  it('sends no empty lists or blank query', () => {
    const query = filtersToApiQuery(emptyFilters, 10);
    expect(query.q).toBeUndefined();
    expect(query.type).toBeUndefined();
    expect(query.host).toBeUndefined();
  });
});

describe('defaults and counts', () => {
  it('sorts by relevance with words, newest without', () => {
    expect(effectiveSort({ q: 'x' })).toBe('relevance');
    expect(effectiveSort({ q: '' })).toBe('newest');
    expect(effectiveSort({ q: 'x', sort: 'score' })).toBe('score');
  });

  it('counts filters but not the query or sort', () => {
    expect(countFilters({ ...emptyFilters, q: 'x', sort: 'score' })).toBe(0);
    expect(countFilters({ ...emptyFilters, types: ['path', 'guide'], subjectId: 'S', duration: 'short' })).toBe(4);
    expect(hasCriteria(emptyFilters)).toBe(false);
    expect(hasCriteria({ ...emptyFilters, hosts: ['a.com'] })).toBe(true);
  });
});

describe('ranking', () => {
  it('reads and writes the ranking URL', () => {
    const state = parseRanking(new URLSearchParams('type=guide&subject=S1&period=week'));
    expect(state).toEqual({ type: 'guide', subjectId: 'S1', period: 'week' });
    expect(rankingHref('en', state)).toBe('/en/ranking?type=guide&subject=S1&period=week');
    expect(rankingHref('ar', { period: 'all' })).toBe('/ar/ranking');
  });

  it('defaults to all time and drops unknown values', () => {
    expect(parseRanking(new URLSearchParams('type=x&period=year'))).toEqual({ type: undefined, subjectId: undefined, period: 'all' });
  });

  it('asks for the best score in the period', () => {
    expect(rankingToApiQuery({ type: 'path', period: 'month' }, 24)).toEqual({
      type: ['path'],
      subjectId: undefined,
      sort: 'score',
      period: 'month',
      limit: 24,
    });
  });
});
