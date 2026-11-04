'use client';

// Client Component: reloading is a browser action.

import { Button } from '@/components/ui/button';

/** Reloads the current URL. On the offline page, that is the page that failed to load. */
export function RetryButton({ label }: { label: string }) {
  return (
    <Button variant="outline" className="mt-2 rounded-full" onClick={() => window.location.reload()}>
      {label}
    </Button>
  );
}
