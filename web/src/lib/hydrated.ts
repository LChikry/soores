import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * False while the server renders and the browser hydrates, true after. For UI that depends on the browser
 * (who is signed in, the window's width): render the server's version first, so hydration matches, then switch.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
