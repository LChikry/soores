'use client';

// Roles, for showing or hiding staff tools. The API checks every request anyway: this only spares users buttons
// they can't use.

import type { UserResponse } from '@/lib/api/generated';

import { useMe } from './session';

export type Role = UserResponse['role'];

/** Moderators and administrators. */
export function canModerate(role: Role | undefined): boolean {
  return role === 'MODERATOR' || role === 'ADMINISTRATOR';
}

export function isAdmin(role: Role | undefined): boolean {
  return role === 'ADMINISTRATOR';
}

/** The signed-in user's role and what it allows; all false for visitors and while loading. */
export function useRole(): { role: Role | undefined; canModerate: boolean; isAdmin: boolean; me: UserResponse | null | undefined } {
  const { me } = useMe();
  const role = me?.role;
  return { role, canModerate: canModerate(role), isAdmin: isAdmin(role), me };
}
