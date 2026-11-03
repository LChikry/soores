// Build error if a Client Component ever imports this module: the data (and,
// later, API credentials) must stay on the server.
import 'server-only';

import { cacheLife, cacheTag } from 'next/cache';

import dummy from '@/data/dummy/contents.json';
import type { ContentCard } from './types';

// The only module that knows where content comes from. Today it reads the
// dummy JSON; later each function body becomes a fetch to the Spring Boot API
// and the components using it don't change.
//
// JSON imports are typed loosely (`type` is `string`, not 'resource' | …), so
// the cast is needed. The API client should validate responses instead.
const items = dummy.items as ContentCard[];

function newestFirst(a: ContentCard, b: ContentCard): number {
  return Date.parse(b.createdAt) - Date.parse(a.createdAt);
}

/** Lowercase and strip accents, so "thermo" matches "Thermodynamique". */
function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

// Later: GET /api/v1/resources (release 1), then GET /api/v1/contents
export async function getExploreContents(): Promise<ContentCard[]> {
  // 'use cache' stores the result so the Explore page can be prerendered at
  // build time; 'minutes' refreshes it in the background about every minute.
  // The 'explore' tag lets a future revalidateTag('explore') refresh it on demand.
  'use cache';
  cacheLife('minutes');
  cacheTag('explore');

  return [...items].sort(newestFirst);
}

// Later: GET /api/v1/contents?search_query=…
export async function searchContents(query: string): Promise<ContentCard[]> {
  // The `query` argument is part of the cache key: each distinct query gets
  // its own cache entry.
  'use cache';
  cacheLife('minutes');
  cacheTag('search');

  const terms = normalize(query.trim()).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];

  return items
    .filter((item) => {
      const title = normalize(item.title);
      return terms.every((term) => title.includes(term));
    })
    .sort(newestFirst);
}
