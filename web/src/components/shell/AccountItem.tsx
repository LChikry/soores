'use client';

// Client Component: who is signed in is only known in the browser (GET /api/v1/users/me), so the server HTML
// always shows "Sign in", and signed-in users see it switch to their account right after the page loads.
// The prerendered page stays the same for everyone, which is what lets a CDN cache it.

import {
  GearIcon,
  ShieldCheckIcon,
  SignOutIcon,
  StackIcon,
  TagIcon,
  UserCircleIcon,
  UserIcon,
  UsersIcon,
} from '@phosphor-icons/react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

import { ContributorAvatar } from '@/components/content/ContributorAvatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';
import { signInHref } from '@/lib/auth/next-path';
import { canModerate, isAdmin, type Role } from '@/lib/auth/roles';
import { useMe, useSignOut } from '@/lib/auth/session';
import { useHydrated } from '@/lib/hydrated';

import { railItemClassName, RailItemContent } from './RailItem';

type AccountItemProps = {
  lang: Locale;
  labels: Messages['nav'];
  pathname: string | null; // from NavRail; null in its prerendered fallback, where the URL isn't known yet
  side: 'left' | 'right'; // towards the content; on phones Radix moves the menu above the bottom bar if needed
};

export function AccountItem(props: AccountItemProps) {
  // Before hydration there is no answer yet: "Sign in", like the server HTML.
  return useHydrated() ? <LiveAccountItem {...props} /> : <SignInLink {...props} />;
}

function LiveAccountItem(props: AccountItemProps) {
  const { me } = useMe();
  // Only rendered in the browser, where the query string is known without suspending.
  const search = useSearchParams().toString();
  if (!me) return <SignInLink {...props} search={search} />;
  return (
    <AccountMenu {...props} me={{ id: me.id, username: me.username, displayName: displayName(me), avatarUrl: me.avatarUrl, role: me.role }} />
  );
}

function SignInLink({ lang, labels, pathname, search = '' }: AccountItemProps & { search?: string }) {
  const onAuthPage = pathname === `/${lang}/sign-in` || pathname === `/${lang}/sign-up`;
  // Come back here after signing in, unless "here" is already the sign-in page.
  const href =
    onAuthPage || !pathname ? `/${lang}/sign-in` : signInHref(lang, search ? `${pathname}?${search}` : pathname);

  return (
    <Link href={href} aria-current={onAuthPage ? 'page' : undefined} className={railItemClassName}>
      <RailItemContent icon={UserCircleIcon} label={labels.signIn} selected={onAuthPage} />
    </Link>
  );
}

function AccountMenu({
  lang,
  labels,
  side,
  me,
}: AccountItemProps & { me: { id: string; username: string; displayName: string; avatarUrl?: string; role: Role } }) {
  const signOut = useSignOut();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={railItemClassName}>
        <span className="flex h-8 w-14 items-center justify-center rounded-full transition-colors group-hover:bg-accent">
          <ContributorAvatar contributor={me} locale={lang} className="size-7 text-[11px]" />
        </span>
        <span className="line-clamp-2 max-w-full text-center break-words">{labels.account}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent side={side} align="end" sideOffset={8} className="w-56">
        <DropdownMenuLabel className="font-normal">
          <span className="block truncate font-medium" dir="auto">
            {me.displayName}
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            {interpolate(labels.signedInAs, { name: `@${me.username}` })}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href={`/${lang}/u/${me.username}`}>
            <UserIcon aria-hidden />
            {labels.profile}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={`/${lang}/me`}>
            <StackIcon aria-hidden />
            {labels.myStuff}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={`/${lang}/settings`}>
            <GearIcon aria-hidden />
            {labels.settings}
          </Link>
        </DropdownMenuItem>
        {canModerate(me.role) && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href={`/${lang}/moderation`}>
                <ShieldCheckIcon aria-hidden />
                {labels.moderation}
              </Link>
            </DropdownMenuItem>
          </>
        )}
        {isAdmin(me.role) && (
          <>
            <DropdownMenuItem asChild>
              <Link href={`/${lang}/admin/users`}>
                <UsersIcon aria-hidden />
                {labels.adminUsers}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={`/${lang}/admin/subjects`}>
                <TagIcon aria-hidden />
                {labels.adminSubjects}
              </Link>
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={signOut.isPending} onSelect={() => signOut.mutate()}>
          <SignOutIcon aria-hidden className="rtl:-scale-x-100" />
          {labels.signOut}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** "Amina Kabbaj" → "Amina K.", the way cards show contributors (UserDirectory on the server). */
function displayName(me: { firstName: string; lastName?: string }): string {
  return me.lastName ? `${me.firstName} ${me.lastName.charAt(0)}.` : me.firstName;
}
