'use client';

// Client Component: the audit log (GET /moderation/audit), newest first. Actors are shown by name, looked up once
// each (GET /users/{id}, cached).

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import Link from 'next/link';

import { RelativeTime } from '@/components/common/RelativeTime';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/i18n/config';
import { getAuditLog, getUserProfile, type AuditEntry } from '@/lib/api/generated';
import { formatAbsoluteDate, toRelativeTimeStyle } from '@/lib/format/date';

import type { StaffMessages } from './messages';

export function AuditLog({ lang, messages }: { lang: Locale; messages: StaffMessages }) {
  const m = messages.staff;
  const log = useInfiniteQuery({
    queryKey: ['moderation', 'audit'],
    queryFn: async ({ pageParam }) => (await getAuditLog({ query: { cursor: pageParam, limit: 30 }, throwOnError: true })).data,
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last) => (last.nextCursor ? Number(last.nextCursor) : undefined),
  });
  const entries = log.data?.pages.flatMap((page) => page.items ?? []) ?? [];

  if (log.isPending) return <p className="text-muted-foreground">{m.loading}</p>;
  if (log.isError) return <p role="alert" className="text-destructive">{m.error}</p>;
  return (
    <div className="grid gap-4">
      {entries.length === 0 && <p className="py-8 text-muted-foreground">{m.auditEmpty}</p>}
      <ol className="grid gap-2">
        {entries.map((entry) => (
          <li key={entry.id}>
            <Entry entry={entry} lang={lang} messages={messages} />
          </li>
        ))}
      </ol>
      {log.hasNextPage && (
        <Button variant="outline" className="w-fit rounded-full" disabled={log.isFetchingNextPage} onClick={() => void log.fetchNextPage()}>
          {m.loadMore}
        </Button>
      )}
    </div>
  );
}

function targetHref(lang: string, entry: AuditEntry): string | null {
  const segment = { RESOURCE: 'resources', GUIDE: 'guides', PATH: 'paths' }[entry.targetType];
  return segment ? `/${lang}/${segment}/${entry.targetId}` : null;
}

function Entry({ entry, lang, messages }: { entry: AuditEntry; lang: Locale; messages: StaffMessages }) {
  const m = messages.staff;
  const actor = useQuery({
    queryKey: ['user', entry.actorId],
    queryFn: async () => (await getUserProfile({ path: { id: entry.actorId! }, throwOnError: true })).data,
    enabled: !!entry.actorId,
    staleTime: Infinity,
  });
  const action = (m.actions as Record<string, string>)[entry.action] ?? entry.action;
  const target = (messages.community.targets as Record<string, string>)[entry.targetType] ?? entry.targetType;
  const href = targetHref(lang, entry);
  const payload = Object.keys(entry.payload ?? {}).length ? JSON.stringify(entry.payload, null, 2) : null;

  return (
    <article className="grid gap-1 rounded-xl border p-3 text-sm">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-semibold">{action}</span>
        <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">{target}</span>
        {href ? (
          <Link href={href} dir="ltr" className="font-mono text-xs underline-offset-4 hover:underline">
            {entry.targetId}
          </Link>
        ) : (
          <span dir="ltr" className="font-mono text-xs">
            {entry.targetId}
          </span>
        )}
        <span className="ms-auto text-xs text-muted-foreground">
          #{entry.seq} ·{' '}
          <RelativeTime dateTime={entry.createdAt} locale={lang} absolute={formatAbsoluteDate(entry.createdAt, lang)} relativeStyle={toRelativeTimeStyle(messages.time.relativeStyle)} />
        </span>
      </p>
      <p dir="auto">{entry.reason}</p>
      <p className="text-xs text-muted-foreground">
        {m.actor}{' '}
        {actor.data ? (
          <Link href={`/${lang}/u/${actor.data.username}`} dir="auto" className="font-medium text-foreground hover:underline">
            {actor.data.displayName}
          </Link>
        ) : (
          <span dir="ltr">{entry.actorId ?? '—'}</span>
        )}
      </p>
      {payload && (
        <details className="text-xs">
          <summary className="cursor-pointer text-muted-foreground">{m.details}</summary>
          <pre dir="ltr" className="mt-1 overflow-x-auto rounded-lg bg-muted p-2">
            {payload}
          </pre>
        </details>
      )}
    </article>
  );
}
