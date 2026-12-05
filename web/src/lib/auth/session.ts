'use client';

// Who is signed in, for Client Components. The answer comes from GET /api/v1/users/me (the session cookie is
// HttpOnly, so JavaScript can't look at it), cached by TanStack Query and shared by every component that asks.

import { hashKey, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getCurrentUser, signOut, type UserResponse } from '@/lib/api/generated';
import { getCurrentUserQueryKey } from '@/lib/api/generated/@tanstack/react-query.gen';
import { unregisterOnSignOut } from '@/lib/push/push';

export const meQueryKey = getCurrentUserQueryKey();

/** The signed-in user, null for a visitor, undefined while it is being checked (or if the check failed). */
export function useMe(): {
  me: UserResponse | null | undefined;
  isLoading: boolean;
  isError: boolean;
  retry: () => void;
} {
  const query = useQuery({
    queryKey: meQueryKey,
    queryFn: async () => {
      const { data, response } = await getCurrentUser();
      // A visitor: not an error. The API answers 204 (no one is signed in); 401 is kept for an older server.
      if (response?.status === 204 || response?.status === 401) return null;
      if (!data) throw new Error(`GET /users/me answered ${response?.status ?? 'nothing'}`);
      return data;
    },
    staleTime: 5 * 60_000,
    retry: 1,
  });
  return { me: query.data, isLoading: query.isPending, isError: query.isError, retry: () => void query.refetch() };
}

/** Signs out, then forgets everything cached for the old user (drafts and the like). */
export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      // While still signed in: this browser stops getting the account's push notifications.
      await unregisterOnSignOut();
      await signOut({ throwOnError: true });
    },
    onSettled: () => {
      // Update "me" in place: the components showing the account are subscribed to that very query, and a
      // removed query would leave them showing the old user.
      queryClient.setQueryData(meQueryKey, null);
      // Anything else may be private (drafts), and public lists are cheap to fetch again.
      const me = hashKey(meQueryKey);
      queryClient.removeQueries({ predicate: (query) => query.queryHash !== me });
    },
  });
}

/** After signing in or up: the response already says who it is, no need to ask /users/me again. */
export function useSetMe() {
  const queryClient = useQueryClient();
  return (user: UserResponse) => queryClient.setQueryData(meQueryKey, user);
}
