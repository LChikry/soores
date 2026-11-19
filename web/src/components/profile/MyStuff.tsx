'use client';

// Client Component: "My stuff" (release_2.md "Profiles and My stuff"): the signed-in user's drafts (resource drafts,
// guide and path drafts) and what they published, with Continue / Discard and Edit / Delete.

import { BookOpenTextIcon, LinkSimpleIcon, PathIcon, PlusIcon } from '@phosphor-icons/react';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';

import { RelativeTime } from '@/components/common/RelativeTime';
import { ThumbnailImage } from '@/components/content/ThumbnailImage';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';
import { deleteGuide, deletePath, discardResourceDraft, listContents, listMyDrafts, listMyResourceDrafts } from '@/lib/api/generated';
import { asProblem, problemMessage } from '@/lib/api/problem';
import { useMe } from '@/lib/auth/session';
import { formatAbsoluteDate, toRelativeTimeStyle } from '@/lib/format/date';
import { hueStyle } from '@/lib/format/hue';

export type MyStuffMessages = Pick<Messages, 'me' | 'contentType' | 'problems' | 'time' | 'contentPage'>;

const icons = { RESOURCE: LinkSimpleIcon, GUIDE: BookOpenTextIcon, PATH: PathIcon };

export function MyStuff({ lang, messages }: { lang: Locale; messages: MyStuffMessages }) {
  const m = messages.me;
  const { me } = useMe();
  const queryClient = useQueryClient();
  const [confirm, setConfirm] = useState<{ title: string; body: string; label: string; run: () => Promise<string | null> } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const resourceDrafts = useQuery({ queryKey: ['me', 'resource-drafts'], queryFn: async () => (await listMyResourceDrafts({ throwOnError: true })).data });
  const drafts = useQuery({ queryKey: ['me', 'drafts'], queryFn: async () => (await listMyDrafts({ throwOnError: true })).data });
  const published = useInfiniteQuery({
    queryKey: ['me', 'published', me?.id],
    queryFn: async ({ pageParam }) =>
      (await listContents({ query: { contributorId: me!.id, sort: 'newest', cursor: pageParam || undefined, limit: 24 }, throwOnError: true })).data,
    initialPageParam: '',
    getNextPageParam: (last) => last.nextCursor,
    enabled: !!me,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['me'] });
  const time = (iso: string) => (
    <RelativeTime dateTime={iso} locale={lang} absolute={formatAbsoluteDate(iso, lang)} relativeStyle={toRelativeTimeStyle(messages.time.relativeStyle)} />
  );
  const run = async (call: () => Promise<{ error?: unknown; response?: Response }>) => {
    try {
      const { error: failure, response } = await call();
      return response?.ok ? null : problemMessage(asProblem(failure), response?.status, messages.problems);
    } catch {
      return messages.problems.unexpected;
    }
  };
  const remove = (type: 'GUIDE' | 'PATH', id: string, draft: boolean) =>
    setConfirm({
      title: draft ? m.discardTitle : messages.contentPage.deleteTitle,
      body: draft ? m.discardBody : messages.contentPage.deleteBody,
      label: draft ? m.discard : m.delete,
      run: () => run(() => (type === 'GUIDE' ? deleteGuide : deletePath)({ path: { id } })),
    });

  const publishedItems = published.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="grid gap-10">
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" className="gap-1.5 rounded-full">
          <Link href={`/${lang}/resources/new`}>
            <PlusIcon aria-hidden />
            {m.addResource}
          </Link>
        </Button>
        <Button asChild variant="outline" className="gap-1.5 rounded-full">
          <Link href={`/${lang}/guides/new`}>
            <PlusIcon aria-hidden />
            {m.createGuide}
          </Link>
        </Button>
        <Button asChild variant="outline" className="gap-1.5 rounded-full">
          <Link href={`/${lang}/paths/new`}>
            <PlusIcon aria-hidden />
            {m.createPath}
          </Link>
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <section aria-labelledby="my-drafts" className="grid gap-6">
        <h2 id="my-drafts" className="text-xl font-semibold tracking-tight">
          {m.drafts}
        </h2>
        <div className="grid gap-2">
          <h3 className="font-medium">{m.curationDrafts}</h3>
          {drafts.data?.length === 0 && <p className="text-sm text-muted-foreground">{m.noDrafts}</p>}
          <ul role="list" className="grid gap-2">
            {drafts.data?.map((draft) => {
              const segment = draft.type === 'GUIDE' ? 'guides' : 'paths';
              return (
                <Row
                  key={draft.id}
                  icon={draft.type}
                  title={draft.title || m.untitled}
                  meta={
                    <>
                      {messages.contentType[draft.type === 'GUIDE' ? 'guide' : 'path']} · {time(draft.updatedAt)}
                    </>
                  }
                >
                  <Button asChild size="sm" className="rounded-full">
                    <Link href={`/${lang}/${segment}/${draft.id}/edit`}>{m.continue}</Link>
                  </Button>
                  <Button size="sm" variant="ghost" className="rounded-full" onClick={() => remove(draft.type as 'GUIDE' | 'PATH', draft.id, true)}>
                    {m.discard}
                  </Button>
                </Row>
              );
            })}
          </ul>
        </div>
        <div className="grid gap-2">
          <h3 className="font-medium">{m.resourceDrafts}</h3>
          <p className="text-xs text-muted-foreground">{m.resourceDraftsHint}</p>
          {resourceDrafts.data?.length === 0 && <p className="text-sm text-muted-foreground">{m.noDrafts}</p>}
          <ul role="list" className="grid gap-2">
            {resourceDrafts.data?.map((draft) => (
              <Row key={draft.id} icon="RESOURCE" title={draft.title ?? draft.url} thumbnailUrl={draft.thumbnailUrl} hueId={draft.host} meta={<bdi dir="ltr">{draft.host}</bdi>}>
                <Button asChild size="sm" className="rounded-full">
                  <Link href={`/${lang}/resources/new/${draft.id}`}>{m.continue}</Link>
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="rounded-full"
                  onClick={() =>
                    setConfirm({ title: m.discardTitle, body: m.discardBody, label: m.discard, run: () => run(() => discardResourceDraft({ path: { id: draft.id } })) })
                  }
                >
                  {m.discard}
                </Button>
              </Row>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="my-published" className="grid gap-4">
        <h2 id="my-published" className="text-xl font-semibold tracking-tight">
          {m.published}
        </h2>
        {published.isSuccess && publishedItems.length === 0 && <p className="text-sm text-muted-foreground">{m.nothingPublished}</p>}
        <ul role="list" className="grid gap-2">
          {publishedItems.map((item) => {
            const type = item.type.toUpperCase() as 'RESOURCE' | 'GUIDE' | 'PATH';
            const href = `/${lang}/${item.type}s/${item.id}`;
            return (
              <Row
                key={item.id}
                icon={type}
                title={item.title}
                href={href}
                thumbnailUrl={item.thumbnailUrl}
                hueId={item.id}
                meta={
                  <>
                    {messages.contentType[item.type]} · {time(item.createdAt)}
                  </>
                }
              >
                <Button asChild size="sm" variant="outline" className="rounded-full">
                  <Link href={href}>{m.view}</Link>
                </Button>
                {type !== 'RESOURCE' && (
                  <>
                    <Button asChild size="sm" variant="ghost" className="rounded-full">
                      <Link href={`${href}/edit`}>{m.edit}</Link>
                    </Button>
                    <Button size="sm" variant="ghost" className="rounded-full text-destructive" onClick={() => remove(type, item.id, false)}>
                      {m.delete}
                    </Button>
                  </>
                )}
              </Row>
            );
          })}
        </ul>
        {published.hasNextPage && (
          <Button variant="outline" className="w-fit rounded-full" onClick={() => void published.fetchNextPage()} disabled={published.isFetchingNextPage}>
            {m.loadMore}
          </Button>
        )}
      </section>

      <AlertDialog open={!!confirm} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.title}</AlertDialogTitle>
            <AlertDialogDescription>{confirm?.body}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{m.cancel}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async () => {
                if (!confirm) return;
                setError(await confirm.run());
                await refresh();
              }}
            >
              {confirm?.label}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Row({
  icon,
  title,
  href,
  meta,
  thumbnailUrl,
  hueId,
  children,
}: {
  icon: 'RESOURCE' | 'GUIDE' | 'PATH';
  title: string;
  href?: string;
  meta: ReactNode;
  thumbnailUrl?: string;
  hueId?: string;
  children: ReactNode;
}) {
  const Icon = icons[icon];
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-xl p-2 ring-1 ring-border">
      <span aria-hidden className="tint-surface tint-ink relative grid aspect-video w-20 shrink-0 place-items-center overflow-hidden rounded-md" style={hueStyle(hueId ?? title)}>
        <Icon className="size-5" />
        {thumbnailUrl && <ThumbnailImage src={thumbnailUrl} />}
      </span>
      <div className="min-w-0 flex-1">
        <p dir="auto" className="truncate font-medium">
          {href ? (
            <Link href={href} className="hover:underline">
              {title}
            </Link>
          ) : (
            title
          )}
        </p>
        <p className="text-xs text-muted-foreground">{meta}</p>
      </div>
      <div className="flex gap-1">{children}</div>
    </li>
  );
}
