'use client';

// Client Component: the moderation queue (release_2.md "Reports and moderation"): open reports grouped by target,
// oldest first, with count, reasons, reporters and author. Every action needs a reason; acting on a target
// resolves its open reports, so it leaves the queue.

import {
  ArrowCounterClockwiseIcon,
  ArrowSquareOutIcon,
  CheckIcon,
  ProhibitIcon,
  PencilSimpleIcon,
  TrashIcon,
  LinkBreakIcon,
} from '@phosphor-icons/react';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useId, useState } from 'react';

import { RelativeTime } from '@/components/common/RelativeTime';
import { ContributorAvatar } from '@/components/content/ContributorAvatar';
import { moderate } from '@/components/moderation/actions';
import { ReasonDialog } from '@/components/moderation/ReasonDialog';
import { ResourceMetadataDialog } from '@/components/moderation/ResourceMetadataDialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import type { Locale } from '@/i18n/config';
import { interpolate } from '@/i18n/interpolate';
import { richText } from '@/i18n/rich';
import { getModerationQueue, getResource, type QueueItem } from '@/lib/api/generated';
import { formatAbsoluteDate, toRelativeTimeStyle } from '@/lib/format/date';
import { formatFullNumber } from '@/lib/format/number';

import { BlockDialog } from './BlockDialog';
import type { StaffMessages } from './messages';

type Action = 'dismiss' | 'remove' | 'restore' | 'ban' | 'edit' | 'block';

export function ModerationQueue({ lang, messages }: { lang: Locale; messages: StaffMessages }) {
  const m = messages.staff;
  const queryClient = useQueryClient();
  const queue = useInfiniteQuery({
    queryKey: ['moderation', 'queue'],
    queryFn: async ({ pageParam }) => (await getModerationQueue({ query: { cursor: pageParam || undefined, limit: 20 }, throwOnError: true })).data,
    initialPageParam: '',
    getNextPageParam: (last) => last.nextCursor,
  });
  const items = queue.data?.pages.flatMap((page) => page.items ?? []) ?? [];
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['moderation'] });

  if (queue.isPending) return <p className="text-muted-foreground">{m.loading}</p>;
  if (queue.isError) {
    return (
      <div role="alert" className="flex items-center gap-3">
        <span className="text-destructive">{m.error}</span>
        <Button variant="outline" size="sm" className="rounded-full" onClick={() => void queue.refetch()}>
          {m.retry}
        </Button>
      </div>
    );
  }
  return (
    <div className="grid gap-4">
      {items.length === 0 && <p className="py-12 text-center text-muted-foreground">{m.queueEmpty}</p>}
      <ol className="grid gap-4">
        {items.map((item) => (
          <li key={`${item.targetType}-${item.targetId}`}>
            <QueueCard item={item} lang={lang} messages={messages} onDone={refresh} />
          </li>
        ))}
      </ol>
      {queue.hasNextPage && (
        <Button variant="outline" className="w-fit rounded-full" disabled={queue.isFetchingNextPage} onClick={() => void queue.fetchNextPage()}>
          {queue.isFetchingNextPage ? m.loading : m.loadMore}
        </Button>
      )}
    </div>
  );
}

function contentHref(lang: string, type: QueueItem['targetType'], id: string): string | null {
  switch (type) {
    case 'RESOURCE':
      return `/${lang}/resources/${id}`;
    case 'GUIDE':
      return `/${lang}/guides/${id}`;
    case 'PATH':
      return `/${lang}/paths/${id}`;
    default:
      return null;
  }
}

function targetHref(lang: string, item: QueueItem): string | null {
  switch (item.targetType) {
    case 'USER':
      return item.author ? `/${lang}/u/${item.author.username}` : null;
    case 'COMMENT':
      // A comment has no page of its own: open the item it was posted on.
      return item.parent ? contentHref(lang, item.parent.type, item.parent.id) : null;
    default:
      return contentHref(lang, item.targetType, item.targetId);
  }
}

function QueueCard({ item, lang, messages, onDone }: { item: QueueItem; lang: Locale; messages: StaffMessages; onDone: () => Promise<void> }) {
  const m = messages.staff;
  const mm = messages.moderation;
  const ids = useId();
  const [action, setAction] = useState<Action | null>(null);
  const [showReports, setShowReports] = useState(false);
  const [removeAll, setRemoveAll] = useState(false);
  const [blockInitial, setBlockInitial] = useState<{ kind: 'URL' | 'HOST'; value: string; host?: string } | null>(null);
  const target = messages.community.targets[item.targetType];
  const isContent = item.targetType !== 'USER';
  const href = targetHref(lang, item);
  const close = (open: boolean) => !open && setAction(null);
  const done = async (failure: string | null) => {
    if (!failure) await onDone();
    return failure;
  };
  const time = (iso: string) => (
    <RelativeTime dateTime={iso} locale={lang} absolute={formatAbsoluteDate(iso, lang)} relativeStyle={toRelativeTimeStyle(messages.time.relativeStyle)} />
  );

  const openBlock = async () => {
    const { data } = await getResource({ path: { id: item.targetId } });
    setBlockInitial(data ? { kind: 'URL', value: data.url, host: data.host } : { kind: 'URL', value: '' });
  };

  return (
    <article aria-labelledby={`${ids}-title`} className="grid gap-3 rounded-2xl border p-4">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium">{target}</span>
        <span className="rounded-full bg-destructive/10 px-2.5 py-0.5 text-xs font-medium text-destructive tabular-nums">
          {interpolate(m.reports, { count: formatFullNumber(item.reportCount, lang) })}
        </span>
        {!item.visible && <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs">{m.alreadyRemoved}</span>}
        <span className="ms-auto text-xs text-muted-foreground">{richText(m.firstReported, { time: time(item.firstReportedAt) })}</span>
      </div>

      <h2 id={`${ids}-title`} dir="auto" className="text-lg leading-snug font-semibold">
        {href && item.targetType !== 'COMMENT' ? (
          <Link href={href} className="hover:underline">
            {item.title ?? item.targetId}
          </Link>
        ) : (
          <span className="whitespace-pre-line">{item.title ?? item.targetId}</span>
        )}
      </h2>

      <ul role="list" className="flex flex-wrap gap-2">
        {item.reasons.map((reason) => (
          <li key={reason.reason} className="rounded-full border px-2.5 py-0.5 text-sm">
            {messages.community.reasons[reason.reason]} <span className="text-muted-foreground tabular-nums">× {formatFullNumber(reason.count, lang)}</span>
          </li>
        ))}
      </ul>

      {item.author && (
        <p className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">{isContent ? m.author : m.reportedUser}</span>
          <ContributorAvatar contributor={item.author} locale={lang} className="size-6 text-[10px]" />
          <Link href={`/${lang}/u/${item.author.username}`} dir="auto" className="font-medium hover:underline">
            {item.author.displayName}
          </Link>
        </p>
      )}

      <div>
        <Button variant="link" className="h-auto p-0 text-sm" aria-expanded={showReports} onClick={() => setShowReports((open) => !open)}>
          {showReports ? m.hideReports : m.showReports}
        </Button>
        {showReports && (
          <ul className="mt-2 grid gap-2 border-s-2 ps-3">
            {item.reports.map((report) => (
              <li key={report.id} className="text-sm">
                <p>
                  <span className="font-medium" dir="auto">
                    {report.reporter?.displayName ?? '—'}
                  </span>{' '}
                  <span className="text-muted-foreground">
                    · {messages.community.reasons[report.reason]} · {time(report.createdAt)}
                  </span>
                </p>
                <p dir="auto" className="text-muted-foreground whitespace-pre-line">
                  {report.details ?? m.noDetails}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap gap-2 border-t pt-3">
        {href && (
          <Button asChild size="sm" variant="ghost" className="gap-1.5 rounded-full">
            <Link href={href}>
              <ArrowSquareOutIcon aria-hidden className="rtl:-scale-x-100" />
              {m.open}
            </Link>
          </Button>
        )}
        <Button size="sm" variant="outline" className="gap-1.5 rounded-full" onClick={() => setAction('dismiss')}>
          <CheckIcon aria-hidden />
          {m.dismiss}
        </Button>
        {isContent &&
          (item.visible ? (
            <Button size="sm" variant="outline" className="gap-1.5 rounded-full" onClick={() => setAction('remove')}>
              <TrashIcon aria-hidden />
              {mm.remove}
            </Button>
          ) : (
            <Button size="sm" variant="outline" className="gap-1.5 rounded-full" onClick={() => setAction('restore')}>
              <ArrowCounterClockwiseIcon aria-hidden />
              {mm.restore}
            </Button>
          ))}
        {item.targetType === 'RESOURCE' && (
          <>
            <Button size="sm" variant="outline" className="gap-1.5 rounded-full" onClick={() => setAction('edit')}>
              <PencilSimpleIcon aria-hidden />
              {mm.editMetadata}
            </Button>
            <Button size="sm" variant="outline" className="gap-1.5 rounded-full" onClick={() => void openBlock()}>
              <LinkBreakIcon aria-hidden />
              {m.block}
            </Button>
          </>
        )}
        {item.author && (
          <Button size="sm" variant="outline" className="gap-1.5 rounded-full text-destructive" onClick={() => setAction('ban')}>
            <ProhibitIcon aria-hidden />
            {isContent ? mm.banAuthor : m.banUser}
          </Button>
        )}
      </div>

      <ReasonDialog
        open={action === 'dismiss'}
        onOpenChange={close}
        title={interpolate(m.dismissTitle, { target })}
        body={m.dismissBody}
        confirmLabel={m.dismiss}
        messages={mm}
        onConfirm={async (reason) => done(await moderate.dismiss(item.targetType, item.targetId, reason, messages.problems))}
      />
      {isContent && (
        <>
          <ReasonDialog
            open={action === 'remove'}
            onOpenChange={close}
            title={interpolate(mm.removeTitle, { target })}
            body={mm.removeBody}
            confirmLabel={mm.remove}
            destructive
            messages={mm}
            onConfirm={async (reason) => done(await moderate.remove(item.targetType as 'RESOURCE', item.targetId, reason, messages.problems))}
          />
          <ReasonDialog
            open={action === 'restore'}
            onOpenChange={close}
            title={interpolate(mm.restoreTitle, { target })}
            body={mm.restoreBody}
            confirmLabel={mm.restore}
            messages={mm}
            onConfirm={async (reason) => done(await moderate.restore(item.targetType as 'RESOURCE', item.targetId, reason, messages.problems))}
          />
        </>
      )}
      {item.author && (
        <ReasonDialog
          open={action === 'ban'}
          onOpenChange={close}
          title={interpolate(mm.banTitle, { name: item.author.displayName })}
          body={mm.banBody}
          confirmLabel={m.ban}
          destructive
          messages={mm}
          onConfirm={async (reason) => done(await moderate.ban(item.author!.id, reason, removeAll, messages.problems))}
        >
          <div className="flex items-center gap-2">
            <Checkbox id={`${ids}-all`} checked={removeAll} onCheckedChange={(checked) => setRemoveAll(checked === true)} />
            <Label htmlFor={`${ids}-all`} className="font-normal">
              {mm.removeContent}
            </Label>
          </div>
        </ReasonDialog>
      )}
      {action === 'edit' && (
        <ResourceMetadataDialog
          resourceId={item.targetId}
          messages={messages}
          metadataMessages={messages.metadata}
          onClose={() => setAction(null)}
          onSaved={() => void onDone()}
        />
      )}
      {blockInitial && <BlockDialog initial={blockInitial} messages={messages} onClose={() => setBlockInitial(null)} onDone={() => void onDone()} />}
    </article>
  );
}
