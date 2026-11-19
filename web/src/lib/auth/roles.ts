'use client';

// Roles, for showing or hiding staff tools. The API checks every request anyway: this only spares users buttons
// they can't use.

import type { UserResponse } from '@/lib/api/generated';

import { useHydrated } from '@/lib/hydrated';

import { useMe } from './session';

export type Role = UserResponse['role'];

/** Moderators and administrators. */
export function canModerate(role: Role | undefined): boolean {
  return role === 'MODERATOR' || role === 'ADMINISTRATOR';
}

export function isAdmin(role: Role | undefined): boolean {
  return role === 'ADMINISTRATOR';
}

/**
 * The signed-in user and what their role allows; all false for visitors and while loading. `me` stays undefined
 * until the page has hydrated, so the server HTML (which never knows who is looking) and the first browser render
 * match, even when the answer is already cached.
 */
export function useRole(): { role: Role | undefined; canModerate: boolean; isAdmin: boolean; me: UserResponse | null | undefined } {
  const hydrated = useHydrated();
  const live = useMe().me;
  const me = hydrated ? live : undefined;
  const role = me?.role;
  return { role, canModerate: canModerate(role), isAdmin: isAdmin(role), me };
}
