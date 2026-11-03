'use client';

// Shown inside the app shell when a page fails to render, typically because the
// API didn't answer. A Client Component because Next.js error boundaries must be:
// they catch errors in the browser too, and reset() renders the page again.

import { WarningCircleIcon } from '@phosphor-icons/react';

import { useErrorMessages } from '@/components/shell/Providers';
import { Button } from '@/components/ui/button';

export default function PageError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const messages = useErrorMessages();

  return (
    <section role="alert" className="mx-auto flex max-w-md flex-col items-center gap-4 py-24 text-center">
      <WarningCircleIcon aria-hidden className="size-12 text-muted-foreground" />
      <h1 className="text-2xl font-semibold">{messages.title}</h1>
      <p className="text-muted-foreground">{messages.body}</p>
      <Button variant="outline" className="mt-2 rounded-full" onClick={reset}>
        {messages.retry}
      </Button>
    </section>
  );
}
