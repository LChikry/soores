'use client';

// Client Component: whether the browser is online is only known in the browser. While offline, pages come from the
// copies the service worker kept (public/sw.js), so this line under the top bar says they may be out of date. It is
// hidden on the offline page (data-offline-page), which already says the same.

import { WifiSlashIcon } from '@phosphor-icons/react';
import { useSyncExternalStore } from 'react';

function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

export function OfflineNotice({ label }: { label: string }) {
  // Online on the server and while hydrating, so the prerendered HTML has no notice.
  const offline = useSyncExternalStore(
    subscribe,
    () => !navigator.onLine,
    () => false,
  );

  return (
    // The status region is always there, so screen readers announce the line when it appears.
    <div role="status" className="[body:has([data-offline-page])_&]:hidden">
      {offline && (
        <p className="flex items-center justify-center gap-2 border-t bg-muted px-4 py-1.5 text-center text-xs text-muted-foreground">
          <WifiSlashIcon aria-hidden className="size-4 shrink-0" />
          {label}
        </p>
      )}
    </div>
  );
}
