'use client';

// Client Component: moderation and admin pages are for staff only. Visitors are sent to sign in; signed-in users
// without the role get a short explanation. The API enforces the same rules on every request anyway.

import type { ReactNode } from 'react';

import { RequireSignIn } from '@/components/auth/RequireSignIn';
import type { Locale } from '@/i18n/config';
import { useRole } from '@/lib/auth/roles';

export function StaffGuard({
  lang,
  level,
  deniedMessage,
  children,
}: {
  lang: Locale;
  level: 'moderator' | 'admin';
  deniedMessage: string;
  children: ReactNode;
}) {
  return (
    <RequireSignIn lang={lang} fallback={<Skeleton />}>
      <RoleCheck level={level} deniedMessage={deniedMessage}>
        {children}
      </RoleCheck>
    </RequireSignIn>
  );
}

function RoleCheck({ level, deniedMessage, children }: { level: 'moderator' | 'admin'; deniedMessage: string; children: ReactNode }) {
  const { me, canModerate, isAdmin } = useRole();
  if (me === undefined) return <Skeleton />;
  const allowed = level === 'admin' ? isAdmin : canModerate;
  return allowed ? children : <p className="py-16 text-center text-muted-foreground">{deniedMessage}</p>;
}

function Skeleton() {
  return <div aria-hidden className="h-64 animate-pulse rounded-2xl bg-muted" />;
}
