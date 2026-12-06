// Build error if a Client Component ever imports this module: it calls the API with the server's own address.
import 'server-only';

import { cacheLife, cacheTag } from 'next/cache';

import {
  getGuide,
  getGuideUsedIn,
  getPath,
  getResource,
  getResourceUsedIn,
  getSubject,
  getProfile,
  getUserProfile,
  listSubjects,
  type GuideResponse,
  type PathResponse,
  type ProfileResponse,
  type ResourceResponse,
  type SubjectResponse,
  type UsedInItem,
  type UserSummary,
} from './generated';
import { serverClient } from './server-client';

// The resource page's data. Each piece is cached on its own ('use cache', refreshed about every minute), so the
// page stays fast while a resource, its subject and its contributor change independently. Tags allow refreshing
// one of them on demand later (revalidateTag('resource:ID')). These fetches are anonymous, and in the deployed stack
// anonymous reads come from a database standby that can lag a write by up to 10 s: a revalidation right after a
// mutation could cache the old data again (docs/ai-sync/2026-12-05-backend-content-read-replica.md).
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

export async function getProfileByUsername(username: string): Promise<ProfileResponse | null> {
  'use cache';
  cacheLife('minutes');
  cacheTag(`profile:${username}`);
  const { data, response } = await getProfile({ client: serverClient, path: { username } });
  return found(data, response, `profile ${username}`);
}

export async function getSubjects(): Promise<SubjectResponse[]> {
  'use cache';
  cacheLife('hours');
  cacheTag('subjects');
  const { data } = await listSubjects({ client: serverClient, throwOnError: true });
  return data;
}

/** Published guides and paths that include this resource (or paths that include this guide). */
export async function getUsedIn(type: 'resource' | 'guide', id: string): Promise<UsedInItem[]> {
  'use cache';
  cacheLife('minutes');
  cacheTag(`used-in:${id}`);
  const call = type === 'resource' ? getResourceUsedIn : getGuideUsedIn;
  const { data, response } = await call({ client: serverClient, path: { id } });
  return found(data, response, `used-in ${id}`) ?? [];
}

// Guides and paths change more often than resources (their authors keep editing them), so their cache entries are
// refreshed after 30 seconds instead of a minute.
const curationLife = { stale: 30, revalidate: 30, expire: 3600 };

export async function getGuideById(id: string): Promise<GuideResponse | null> {
  'use cache';
  cacheLife(curationLife);
  cacheTag(`guide:${id}`);
  const { data, response } = await getGuide({ client: serverClient, path: { id } });
  return found(data, response, `guide ${id}`);
}

export async function getPathById(id: string): Promise<PathResponse | null> {
  'use cache';
  cacheLife(curationLife);
  cacheTag(`path:${id}`);
  const { data, response } = await getPath({ client: serverClient, path: { id } });
  return found(data, response, `path ${id}`);
}

function found<T>(data: T | undefined, response: Response | undefined, what: string): T | null {
  if (response?.status === 404) return null;
  if (data === undefined) throw new Error(`Couldn't load ${what}: ${response?.status ?? 'no response'}`);
  return data;
}
