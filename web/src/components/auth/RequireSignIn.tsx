'use client';

// Client Component: pages only signed-in users can use (creating a resource). Visitors are sent to sign in and
// brought back here afterwards (FR-OTH-01). The API checks the session on every request anyway: this only spares
// visitors a form they can't submit.

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';

import { useErrorMessages } from '@/components/shell/Providers';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/i18n/config';
import { signInHref } from '@/lib/auth/next-path';
import { useMe } from '@/lib/auth/session';
import { useHydrated } from '@/lib/hydrated';

export function RequireSignIn({ lang, fallback, children }: { lang: Locale; fallback: ReactNode; children: ReactNode }) {
  const hydrated = useHydrated();
  return hydrated ? <Guard lang={lang} fallback={fallback}>{children}</Guard> : fallback;
}

function Guard({ lang, fallback, children }: { lang: Locale; fallback: ReactNode; children: ReactNode }) {
  const { me, isError, retry } = useMe();
  const errorMessages = useErrorMessages();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (me === null) router.replace(signInHref(lang, pathname));
  }, [me, lang, pathname, router]);

  // The API didn't answer "who is this?": say so rather than show the skeleton forever.
  if (isError && me === undefined) {
    return (
      <div role="alert" className="grid justify-items-start gap-3">
        <p className="font-medium">{errorMessages.title}</p>
        <p className="text-sm text-muted-foreground">{errorMessages.body}</p>
        <Button variant="outline" className="rounded-full" onClick={retry}>
          {errorMessages.retry}
        </Button>
      </div>
    );
  }
  return me ? children : fallback;
}
