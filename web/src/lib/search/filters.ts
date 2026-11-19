// Search filters and sorts (release_2.md "Search, filters, ranking"), kept in the URL so results are shareable and
// Back works: /en/search?q=python&type=path&subject=…&sort=score. This module maps the URL to filters, filters to
// the URL, and filters to GET /contents' query. No React, so Server and Client Components share it.

import type { ListContentsData } from '@/lib/api/generated';

type ApiQuery = NonNullable<ListContentsData['query']>;

export const contentTypes = ['resource', 'guide', 'path'] as const;
export const entryLevels = ['NEWCOMER', 'BEGINNER', 'INTERMEDIATE', 'COMPETENT', 'EXPERT'] as const;
export const exitLevels = ['BEGINNER', 'INTERMEDIATE', 'COMPETENT', 'EXPERT'] as const;
export const purposes = ['BREADTH_AND_DEPTH', 'BREADTH', 'DEPTH'] as const;
export const sorts = ['relevance', 'newest', 'score', 'longest', 'shortest'] as const;
export const periods = ['week', 'month', 'all'] as const;

/** The duration ranges the UI offers, in minutes: < 1 h, 1–5 h, 5–20 h, 20 h +. */
export const durations = {
  short: { max: 60 },
  medium: { min: 60, max: 300 },
  long: { min: 300, max: 1200 },
  veryLong: { min: 1200 },
} as const satisfies Record<string, { min?: number; max?: number }>;
export type Duration = keyof typeof durations;

export type ContentType = (typeof contentTypes)[number];
export type Sort = (typeof sorts)[number];
export type Period = (typeof periods)[number];

export type SearchFilters = {
  q: string;
  types: ContentType[];
  subjectId?: string;
  entryLevel?: (typeof entryLevels)[number];
  exitLevel?: (typeof exitLevels)[number];
  languages: string[];
  resourceTypes: string[];
  hosts: string[];
  providers: string[];
  purpose?: (typeof purposes)[number];
  duration?: Duration;
  sort?: Sort; // undefined = the default for the query (relevance with words, newest without)
};

export const emptyFilters: SearchFilters = { q: '', types: [], languages: [], resourceTypes: [], hosts: [], providers: [] };

/** URL parameter names, short and readable. */
const param = {
  q: 'q',
  types: 'type',
  subjectId: 'subject',
  entryLevel: 'entry',
  exitLevel: 'exit',
  languages: 'language',
  resourceTypes: 'rtype',
  hosts: 'host',
  providers: 'provider',
  purpose: 'purpose',
  duration: 'duration',
  sort: 'sort',
} as const;

type Params = URLSearchParams | Record<string, string | string[] | undefined>;

function all(params: Params, name: string): string[] {
  const values = params instanceof URLSearchParams ? params.getAll(name) : [params[name] ?? []].flat();
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function oneOf<T extends string>(params: Params, name: string, allowed: readonly T[]): T | undefined {
  const value = all(params, name)[0];
  return (allowed as readonly string[]).includes(value ?? '') ? (value as T) : undefined;
}

/** Reads filters from the URL. Unknown values are dropped, so a hand-edited URL can't break the page. */
export function parseFilters(params: Params): SearchFilters {
  const q = all(params, param.q)[0] ?? '';
  const entryLevel = oneOf(params, param.entryLevel, entryLevels);
  let exitLevel = oneOf(params, param.exitLevel, exitLevels);
  if (entryLevel && exitLevel && entryLevels.indexOf(exitLevel) < entryLevels.indexOf(entryLevel)) exitLevel = undefined;
  const sort = oneOf(params, param.sort, sorts);
  return {
    q,
    types: all(params, param.types).filter((t): t is ContentType => (contentTypes as readonly string[]).includes(t)),
    subjectId: all(params, param.subjectId)[0],
    entryLevel,
    exitLevel,
    languages: all(params, param.languages),
    resourceTypes: all(params, param.resourceTypes),
    hosts: all(params, param.hosts),
    providers: all(params, param.providers),
    purpose: oneOf(params, param.purpose, purposes),
    duration: oneOf(params, param.duration, Object.keys(durations) as Duration[]),
    // Relevance needs words to rank by.
    sort: sort === 'relevance' && !q ? undefined : sort,
  };
}

/** The URL query for these filters, in a stable order (the same filters always give the same URL). */
export function filtersToSearchParams(filters: SearchFilters): URLSearchParams {
  const params = new URLSearchParams();
  const add = (name: string, value: string | undefined) => value && params.append(name, value);
  add(param.q, filters.q.trim());
  filters.types.forEach((value) => add(param.types, value));
  add(param.subjectId, filters.subjectId);
  add(param.entryLevel, filters.entryLevel);
  add(param.exitLevel, filters.exitLevel);
  filters.languages.forEach((value) => add(param.languages, value));
  filters.resourceTypes.forEach((value) => add(param.resourceTypes, value));
  filters.hosts.forEach((value) => add(param.hosts, value));
  filters.providers.forEach((value) => add(param.providers, value));
  add(param.purpose, filters.purpose);
  add(param.duration, filters.duration);
  add(param.sort, filters.sort);
  return params;
}

/** The sort the API will use: the chosen one, else relevance with words and newest without. */
export function effectiveSort(filters: Pick<SearchFilters, 'q' | 'sort'>): Sort {
  return filters.sort ?? (filters.q.trim() ? 'relevance' : 'newest');
}

/** GET /contents' query for these filters. */
export function filtersToApiQuery(filters: SearchFilters, limit: number): ApiQuery {
  const range = filters.duration ? (durations[filters.duration] as { min?: number; max?: number }) : {};
  const list = <T>(values: T[]) => (values.length ? values : undefined);
  return {
    q: filters.q.trim() || undefined,
    type: list(filters.types),
    subjectId: filters.subjectId,
    entryLevel: filters.entryLevel,
    exitLevel: filters.exitLevel,
    language: list(filters.languages),
    resourceType: list(filters.resourceTypes),
    host: list(filters.hosts),
    provider: list(filters.providers),
    purpose: filters.purpose,
    durationMin: range.min,
    durationMax: range.max,
    sort: effectiveSort(filters),
    limit,
  };
}

/** How many filters are set (the query and the sort aside): the number on the Filters button. */
export function countFilters(filters: SearchFilters): number {
  return (
    filters.types.length +
    filters.languages.length +
    filters.resourceTypes.length +
    filters.hosts.length +
    filters.providers.length +
    [filters.subjectId, filters.entryLevel, filters.exitLevel, filters.purpose, filters.duration].filter(Boolean).length
  );
}

/** Whether the search page has anything to search with: words or at least one filter. */
export function hasCriteria(filters: SearchFilters): boolean {
  return !!filters.q.trim() || countFilters(filters) > 0;
}

/** The ranking page's state in the URL: /en/ranking?type=guide&subject=…&period=week. */
export type RankingState = { type?: ContentType; subjectId?: string; period: Period };

export function parseRanking(params: Params): RankingState {
  return {
    type: oneOf(params, 'type', contentTypes),
    subjectId: all(params, 'subject')[0],
    period: oneOf(params, 'period', periods) ?? 'all',
  };
}

export function rankingHref(lang: string, state: RankingState): string {
  const params = new URLSearchParams();
  if (state.type) params.set('type', state.type);
  if (state.subjectId) params.set('subject', state.subjectId);
  if (state.period !== 'all') params.set('period', state.period);
  const query = params.toString();
  return `/${lang}/ranking${query ? `?${query}` : ''}`;
}

/** GET /contents' query for the ranking: best score first, within the period (by creation date). */
export function rankingToApiQuery(state: RankingState, limit: number): ApiQuery {
  return { type: state.type ? [state.type] : undefined, subjectId: state.subjectId, sort: 'score', period: state.period, limit };
}
