'use client';

// Client Component: TanStack Query's cache lives in the browser. One client per
// tab, kept across navigations, so going back to Explore finds the pages it had
// already loaded instead of fetching them again.

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createContext, use, useState, type ReactNode } from 'react';

import type { Messages } from '@/i18n/dictionaries';

// Sets up the generated API client for the browser (CSRF header) before any component uses it.
import '@/lib/api/browser-client';

// error.tsx files get no props and can't load dictionaries (server-only), so the layout hands their strings
// down here.
const ErrorMessagesContext = createContext<Messages['error'] | null>(null);

export function useErrorMessages(): Messages['error'] {
  const messages = use(ErrorMessagesContext);
  if (!messages) throw new Error('useErrorMessages() outside <Providers>');
  return messages;
}

export function Providers({ errorMessages, children }: { errorMessages: Messages['error']; children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 60_000, retry: 1, refetchOnWindowFocus: false } },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <ErrorMessagesContext value={errorMessages}>{children}</ErrorMessagesContext>
    </QueryClientProvider>
  );
}
