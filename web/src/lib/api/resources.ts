// Build error if a Client Component ever imports this module: it calls the API with the server's own address.
import 'server-only';

import { cacheLife, cacheTag } from 'next/cache';

import { getResource, getSubject, getUserProfile, type ResourceResponse, type SubjectResponse, type UserSummary } from './generated';
import { serverClient } from './server-client';

// The resource page's data. Each piece is cached on its own ('use cache', refreshed about every minute), so the
// page stays fast while a resource, its subject and its contributor change independently. Tags allow refreshing
// one of them on demand later (revalidateTag('resource:ID')).
//
// null = the API answered 404; any other failure throws and error.tsx takes over.

export async function getResourceById(id: string): Promise<ResourceResponse | null> {
  'use cache';
  cacheLife('minutes');
  cacheTag(`resource:${id}`);
  const { data, response } = await getResource({ client: serverClient, path: { id } });
  return found(data, response, `resource ${id}`);
}

export async function getSubjectById(id: string): Promise<SubjectResponse | null> {
  'use cache';
  cacheLife('hours'); // subjects are renamed rarely
  cacheTag(`subject:${id}`);
  const { data, response } = await getSubject({ client: serverClient, path: { id } });
  return found(data, response, `subject ${id}`);
}

export async function getUserProfileById(id: string): Promise<UserSummary | null> {
  'use cache';
  cacheLife('minutes');
  cacheTag(`user:${id}`);
  const { data, response } = await getUserProfile({ client: serverClient, path: { id } });
  return found(data, response, `user ${id}`);
}

function found<T>(data: T | undefined, response: Response | undefined, what: string): T | null {
  if (response?.status === 404) return null;
  if (data === undefined) throw new Error(`Couldn't load ${what}: ${response?.status ?? 'no response'}`);
  return data;
}
