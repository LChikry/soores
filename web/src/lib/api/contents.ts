// Build error if a Client Component ever imports this module: it calls the API with the server's own address.
import 'server-only';

import { cacheLife, cacheTag } from 'next/cache';

import { listContents } from './generated';
import { serverClient } from './server-client';
import { PAGE_SIZE, type ContentPage } from './types';

/**
 * The first page of Explore (no query) or of a search. Later pages load in the browser (ContentFeed).
 *
 * 'use cache' stores the result, so Explore can be prerendered at build time and refreshed in the background
 * about every minute ('minutes'); each distinct query is its own cache entry. The 'contents' tag lets a future
 * revalidateTag('contents') refresh it on demand.
 */
export async function getContentsPage(query?: string): Promise<ContentPage> {
  'use cache';
  cacheLife('minutes');
  cacheTag('contents');

  const { data } = await listContents({
    client: serverClient,
    query: { search_query: query || undefined, limit: PAGE_SIZE },
    throwOnError: true,
  });
  // An empty answer (a proxy error page, a restarting server) must not be cached as "no content".
  if (!data?.items) throw new Error('GET /api/v1/contents returned no page');
  return data;
}
