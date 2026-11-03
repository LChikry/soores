'use client';

// Client Component: pages only signed-in users can use (creating a resource). Visitors are sent to sign in and
// brought back here afterwards (FR-OTH-01). The API checks the session on every request anyway: this only spares
// visitors a form they can't submit.

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';

import type { Locale } from '@/i18n/config';
import { signInHref } from '@/lib/auth/next-path';
import { useMe } from '@/lib/auth/session';
import { useHydrated } from '@/lib/hydrated';

export function RequireSignIn({ lang, fallback, children }: { lang: Locale; fallback: ReactNode; children: ReactNode }) {
  const hydrated = useHydrated();
  return hydrated ? <Guard lang={lang} fallback={fallback}>{children}</Guard> : fallback;
}

function Guard({ lang, fallback, children }: { lang: Locale; fallback: ReactNode; children: ReactNode }) {
  const { me } = useMe();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (me === null) router.replace(signInHref(lang, pathname));
  }, [me, lang, pathname, router]);

  return me ? children : fallback;
}
