'use client';

// Client Component: the Subscribe button for a subject. It needs the browser: who is signed in, this browser's
// notification state, and the subscriptions, which are private. New resources, guides and paths in the subject reach
// subscribers as push notifications (the notify service).

import { BellRingingIcon, BellSimpleIcon } from '@phosphor-icons/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

import { Button, buttonVariants } from '@/components/ui/button';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';
import { subscribeToSubject, unsubscribeFromSubject } from '@/lib/api/generated';
import { listSubscriptionsOptions, listSubscriptionsQueryKey } from '@/lib/api/generated/@tanstack/react-query.gen';
import { signInHref } from '@/lib/auth/next-path';
import { useMe } from '@/lib/auth/session';
import { useHydrated } from '@/lib/hydrated';
import { enablePush, pushConfigured, usePushState, type PushState } from '@/lib/push/push';

export function SubscribeButton({
  subjectId,
  subjectName,
  lang,
  messages: m,
  compact = false,
}: {
  subjectId: string;
  subjectName: string;
  lang: Locale;
  messages: Messages['notifications'];
  compact?: boolean; // next to a subject's name in a content page's header
}) {
  const hydrated = useHydrated();
  const { me } = useMe();
  const pushState = usePushState();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const subscriptions = useQuery({ ...listSubscriptionsOptions(), enabled: Boolean(me) });
  const [pending, setPending] = useState(false);
  const [hint, setHint] = useState<'turnOn' | 'failed' | null>(null);

  // Nothing until hydrated: it may sit in a part of the page that streams in after the account is already known in
  // the browser, and the server's HTML has no account.
  if (!pushConfigured || !hydrated || me === undefined) return null;
  const size = compact ? 'xs' : 'sm';

  if (me === null) {
    return (
      <Link href={signInHref(lang, pathname)} className={buttonVariants({ variant: 'outline', size })} title={m.signInToSubscribe}>
        <BellSimpleIcon aria-hidden />
        {m.subscribe}
      </Link>
    );
  }

  const subscribed = subscriptions.data?.subjectIds.includes(subjectId) ?? false;

  const toggle = async () => {
    setPending(true);
    setHint(null);
    try {
      let state: PushState = pushState;
      // First, while the click still counts as one: browsers only show the permission prompt in answer to a click.
      if (!subscribed && state === 'off') state = await enablePush(lang).catch(() => state);
      const options = { path: { subjectId }, throwOnError: true as const };
      if (subscribed) await unsubscribeFromSubject(options);
      else await subscribeToSubject(options);
      await queryClient.invalidateQueries({ queryKey: listSubscriptionsQueryKey() });
      // Point to Settings only when notifications can be turned on there: not in a browser that can't show them.
      if (!subscribed && state !== 'on' && state !== 'unsupported') setHint('turnOn');
    } catch {
      setHint('failed');
    } finally {
      setPending(false);
    }
  };

  const Icon = subscribed ? BellRingingIcon : BellSimpleIcon;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant={subscribed ? 'secondary' : 'outline'}
        size={size}
        // The name starts with the visible text, so voice control finds it ("click Subscribed"), and says the state
        // rather than the action, without aria-pressed: "Subscribed to X" is clear, "Unsubscribe from X, pressed" wasn't.
        aria-label={interpolate(subscribed ? m.subscribedTo : m.subscribeTo, { subject: subjectName })}
        disabled={pending || subscriptions.isPending}
        onClick={toggle}
      >
        <Icon aria-hidden weight={subscribed ? 'fill' : 'regular'} />
        {subscribed ? m.subscribed : m.subscribe}
      </Button>
      {hint && (
        <span role="status" className="text-xs text-muted-foreground">
          {hint === 'failed' ? (
            m.subscribeFailed
          ) : (
            <>
              {m.turnOnToHear}{' '}
              <Link href={`/${lang}/settings`} className="font-medium text-foreground underline-offset-4 hover:underline">
                {m.openSettings}
              </Link>
            </>
          )}
        </span>
      )}
    </span>
  );
}
