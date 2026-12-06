'use client';

// Client Component: the Notifications part of Settings. Whether this browser gets push notifications is only known
// in the browser (permission, Firebase token), and the subscriptions are private.

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';
import { subscribeToSubject, unsubscribeFromSubject } from '@/lib/api/generated';
import {
  listSubjectsOptions,
  listSubscriptionsOptions,
  listSubscriptionsQueryKey,
} from '@/lib/api/generated/@tanstack/react-query.gen';
import { disablePush, enablePush, pushConfigured, usePushState, type PushState } from '@/lib/push/push';

export function NotificationsSection({ lang, messages: m }: { lang: Locale; messages: Messages['notifications'] }) {
  const ids = useId();
  if (!pushConfigured) return null;
  return (
    <section aria-labelledby={`${ids}-title`} className="mt-10 grid gap-4">
      <div>
        <h2 id={`${ids}-title`} className="text-xl font-semibold tracking-tight">
          {m.title}
        </h2>
        <p className="text-muted-foreground">{m.intro}</p>
      </div>
      <DeviceSwitch lang={lang} m={m} />
      <Subjects m={m} />
    </section>
  );
}

function DeviceSwitch({ lang, m }: { lang: Locale; m: Messages['notifications'] }) {
  const state = usePushState();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const status: Record<PushState, string> = {
    on: m.isOn,
    off: m.isOff,
    denied: m.denied,
    'needs-install': m.needsInstall,
    unsupported: m.unsupported,
  };

  const toggle = async () => {
    setPending(true);
    setFailed(false);
    try {
      if (state === 'on') await disablePush();
      else await enablePush(lang);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="grid gap-3 rounded-2xl border p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <p className="font-medium">{m.device}</p>
          <p role="status" className="text-sm text-muted-foreground">
            {status[state]}
          </p>
        </div>
        {(state === 'on' || state === 'off') && (
          <Button type="button" variant={state === 'on' ? 'outline' : 'default'} disabled={pending} onClick={toggle}>
            {pending ? m.working : state === 'on' ? m.turnOff : m.turnOn}
          </Button>
        )}
      </div>
      <p className="text-sm text-muted-foreground">{m.whatYouGet}</p>
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {m.failed}
        </p>
      )}
    </div>
  );
}

function Subjects({ m }: { m: Messages['notifications'] }) {
  const ids = useId();
  const queryClient = useQueryClient();
  const subjects = useQuery(listSubjectsOptions());
  const subscriptions = useQuery(listSubscriptionsOptions());
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const chosen = new Set(subscriptions.data?.subjectIds ?? []);

  const set = async (subjectId: string, on: boolean) => {
    setBusy(subjectId);
    setFailed(false);
    try {
      const options = { path: { subjectId }, throwOnError: true as const };
      if (on) await subscribeToSubject(options);
      else await unsubscribeFromSubject(options);
      await queryClient.invalidateQueries({ queryKey: listSubscriptionsQueryKey() });
    } catch {
      setFailed(true);
    } finally {
      setBusy(null);
    }
  };

  return (
    <fieldset className="grid gap-3 rounded-2xl border p-4">
      <legend className="sr-only">{m.subjects}</legend>
      <div className="grid gap-1">
        <p className="font-medium" aria-hidden>
          {m.subjects}
        </p>
        {!subscriptions.isError && <p className="text-sm text-muted-foreground">{chosen.size ? m.subjectsHint : m.noSubjects}</p>}
      </div>
      {subjects.isPending || subscriptions.isPending ? (
        <div aria-hidden className="h-24 animate-pulse rounded-xl bg-muted" />
      ) : subjects.isError || subscriptions.isError ? (
        // Not an empty list: unticked boxes would say "subscribed to nothing" while the notify service is down.
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm">
          <span className="text-destructive">{m.listFailed}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full"
            onClick={() => void Promise.all([subjects.refetch(), subscriptions.refetch()])}
          >
            {m.retry}
          </Button>
        </div>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {subjects.data?.map((subject) => (
            <li key={subject.id} className="flex items-center gap-2">
              <Checkbox
                id={`${ids}-${subject.id}`}
                checked={chosen.has(subject.id)}
                disabled={busy === subject.id}
                onCheckedChange={(checked) => void set(subject.id, checked === true)}
              />
              <Label htmlFor={`${ids}-${subject.id}`} dir="auto" className="font-normal">
                {subject.name}
              </Label>
            </li>
          ))}
        </ul>
      )}
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {m.subscribeFailed}
        </p>
      )}
    </fieldset>
  );
}
