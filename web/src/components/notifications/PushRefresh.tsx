'use client';

// Client Component with no output: signed in, with notifications on in this browser, it sends the Firebase token to
// the server again once per page load (Firebase may have replaced it; see refreshPush).

import { useEffect } from 'react';

import type { Locale } from '@/i18n/config';
import { useMe } from '@/lib/auth/session';
import { pushConfigured, refreshPush } from '@/lib/push/push';

export function PushRefresh({ lang }: { lang: Locale }) {
  const { me } = useMe();
  useEffect(() => {
    if (pushConfigured && me) void refreshPush(lang);
  }, [me, lang]);
  return null;
}
