'use client';

// Client code: it reads the URL and moves the browser to the next page (useRouter).

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import type { Locale } from '@/i18n/config';
import { safeNextPath } from '@/lib/auth/next-path';
import { useMe } from '@/lib/auth/session';

/**
 * Where the sign-in and sign-up forms go once the user is signed in: ?next= when it is a path on this site,
 * Explore otherwise. Also sends away someone who opens these pages while already signed in.
 * Read from the URL at that moment rather than with useSearchParams(), so the forms are part of the static page.
 */
export function useAfterSignIn(lang: Locale): () => void {
  const router = useRouter();
  const { me } = useMe();

  const goNext = () => {
    const next = new URLSearchParams(window.location.search).get('next');
    router.replace(safeNextPath(next, `/${lang}`));
  };

  useEffect(() => {
    if (me) goNext();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the answer to "who is signed in" changes
  }, [me]);

  return goNext;
}
