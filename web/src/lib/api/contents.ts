// Build error if a Client Component ever imports this module: it calls the API with the server's own address.
import 'server-only';

import { cacheLife, cacheTag } from 'next/cache';

import { filtersToApiQuery, type SearchFilters } from '@/lib/search/filters';

import { listContents, type ListContentsData } from './generated';
import { serverClient } from './server-client';
import { PAGE_SIZE, type ContentPage } from './types';

/**
 * The first page of Explore (no query) or of a search. Later pages load in the browser (ContentFeed).
 *
 * 'use cache' stores the result, so Explore can be prerendered at build time and refreshed in the background
 * about every minute ('minutes'); each distinct query is its own cache entry. The 'contents' tag lets a future
 * revalidateTag('contents') refresh it on demand; mind that this anonymous fetch reads a standby that can lag a
 * write by up to 10 s (docs/ai-sync/2026-12-05-backend-content-read-replica.md).
 */
export async function getContentsPage(filters?: SearchFilters): Promise<ContentPage> {
  return getContents(filters ? filtersToApiQuery(filters, PAGE_SIZE) : { limit: PAGE_SIZE });
}

/** Any first page of GET /contents (search, ranking, profiles), cached per distinct query. */
export async function getContents(query: NonNullable<ListContentsData['query']>): Promise<ContentPage> {
  'use cache';
  cacheLife('minutes');
  cacheTag('contents');

  const { data } = await listContents({ client: serverClient, query, throwOnError: true });
  // An empty answer (a proxy error page, a restarting server) must not be cached as "no content".
  if (!data?.items) throw new Error('GET /api/v1/contents returned no page');
  return data;
}
