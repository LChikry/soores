'use client';

// Client Component: the comments under a resource, guide or path. Loaded in the browser (the page HTML is cached for
// everyone; comments change by the minute). Top-level comments come oldest first with all their replies; replies
// go one level deep. Authors edit and delete their own; moderators remove and restore anyone's.

import {
  ArrowFatDownIcon,
  ArrowFatUpIcon,
  ArrowCounterClockwiseIcon,
  ChatCircleIcon,
  DotsThreeIcon,
  FlagIcon,
  PencilSimpleIcon,
  TrashIcon,
} from '@phosphor-icons/react';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useId, useState } from 'react';

import { RelativeTime } from '@/components/common/RelativeTime';
import { ContributorAvatar } from '@/components/content/ContributorAvatar';
import { moderate } from '@/components/moderation/actions';
import { ReasonDialog } from '@/components/moderation/ReasonDialog';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Textarea } from '@/components/ui/textarea';
import type { Locale } from '@/i18n/config';
import { interpolate } from '@/i18n/interpolate';
import {
  createComment,
  deleteComment,
  editComment,
  listComments,
  type CommentResponse,
} from '@/lib/api/generated';
import { asProblem, problemMessage } from '@/lib/api/problem';
import { useRole } from '@/lib/auth/roles';
import { formatAbsoluteDate, toRelativeTimeStyle } from '@/lib/format/date';
import { formatFullNumber } from '@/lib/format/number';

import type { CommunityMessages, TargetType } from './messages';
import { ReportDialog } from './ReportDialog';
import { SignInPrompt } from './SignInPrompt';
import { useVoteSummary } from './VoteControl';

export const COMMENT_MAX = 2000;
const PAGE = 20;

type Context = {
  lang: Locale;
  messages: CommunityMessages;
  contentAuthorId?: string;
  refresh: () => Promise<void>;
};

export function CommentThread({
  targetType,
  targetId,
  contentAuthorId,
  lang,
  messages,
}: {
  targetType: TargetType;
  targetId: string;
  contentAuthorId?: string;
  lang: Locale;
  messages: CommunityMessages;
}) {
  const m = messages.comments;
  const queryClient = useQueryClient();
  const { me } = useRole();
  const headingId = useId();
  const queryKey = ['comments', targetType, targetId, me?.id ?? 'visitor'];
  const comments = useInfiniteQuery({
    queryKey,
    queryFn: async ({ pageParam }) =>
      (await listComments({ query: { targetType, targetId, cursor: pageParam || undefined, limit: PAGE }, throwOnError: true })).data,
    initialPageParam: '',
    getNextPageParam: (last) => last.nextCursor,
    enabled: me !== undefined,
  });
  // The count of visible comments and replies comes with the vote summary (GET /votes), updated by the same request
  // that creates, deletes or removes a comment.
  const summary = useVoteSummary(targetType, targetId);
  const commentCount = summary.data?.commentCount;
  const refresh = async () => {
    await Promise.all([queryClient.invalidateQueries({ queryKey }), queryClient.invalidateQueries({ queryKey: summary.queryKey })]);
  };
  const items = comments.data?.pages.flatMap((page) => page.items ?? []) ?? [];
  const context: Context = { lang, messages, contentAuthorId, refresh };

  return (
    <section id="comments" aria-labelledby={headingId} className="scroll-mt-24">
      <h2 id={headingId} className="mb-4 flex items-center gap-2 text-lg font-semibold">
        {m.heading}
        {commentCount !== undefined && commentCount > 0 && (
          <span className="text-sm font-normal text-muted-foreground">({formatFullNumber(commentCount, lang)})</span>
        )}
      </h2>

      <Composer targetType={targetType} targetId={targetId} context={context} />

      <div className="mt-6" aria-live="polite" aria-busy={comments.isPending}>
        {comments.isPending ? (
          <p className="text-sm text-muted-foreground">{m.loading}</p>
        ) : comments.isError ? (
          <div className="flex items-center gap-3 text-sm">
            <span className="text-destructive">{m.error}</span>
            <Button variant="outline" size="sm" className="rounded-full" onClick={() => void comments.refetch()}>
              {m.retry}
            </Button>
          </div>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground">{m.empty}</p>
        ) : (
          <ol role="list" className="grid gap-6">
            {items.map((comment) => (
              <li key={comment.id}>
                <Comment comment={comment} targetType={targetType} targetId={targetId} context={context} />
              </li>
            ))}
          </ol>
        )}
        {comments.hasNextPage && (
          <Button
            variant="outline"
            className="mt-6 rounded-full"
            disabled={comments.isFetchingNextPage}
            onClick={() => void comments.fetchNextPage()}
          >
            {comments.isFetchingNextPage ? m.loading : m.loadMore}
          </Button>
        )}
      </div>
    </section>
  );
}

function Composer({
  targetType,
  targetId,
  parentId,
  context,
  onDone,
  autoFocus,
}: {
  targetType: TargetType;
  targetId: string;
  parentId?: string;
  context: Context;
  onDone?: () => void;
  autoFocus?: boolean;
}) {
  const { lang, messages } = context;
  const m = messages.comments;
  const { me } = useRole();
  const id = useId();
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [prompt, setPrompt] = useState(false);

  if (me === null && !parentId) {
    return (
      <>
        <Button variant="outline" className="gap-2 rounded-full" onClick={() => setPrompt(true)}>
          <ChatCircleIcon aria-hidden />
          {m.signInToComment}
        </Button>
        <SignInPrompt lang={lang} open={prompt} onOpenChange={setPrompt} messages={messages.community} />
      </>
    );
  }
  if (!me) return null;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const text = body.trim();
    if (!text) return;
    setPending(true);
    setError(null);
    try {
      const { error: failure, response } = await createComment({ body: { targetType, targetId, parentId, body: text } });
      if (response?.ok) {
        setBody('');
        await context.refresh();
        onDone?.();
      } else {
        setError(problemMessage(asProblem(failure), response?.status, messages.problems));
      }
    } catch {
      setError(messages.problems.unexpected);
    } finally {
      setPending(false);
    }
  };

  const left = COMMENT_MAX - body.length;
  return (
    <form onSubmit={submit} className="grid gap-2">
      <label htmlFor={id} className="sr-only">
        {m.label}
      </label>
      <Textarea
        id={id}
        dir="auto"
        value={body}
        maxLength={COMMENT_MAX}
        autoFocus={autoFocus}
        placeholder={parentId ? m.replyPlaceholder : m.placeholder}
        aria-describedby={`${id}-left`}
        onChange={(event) => setBody(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && onDone) onDone();
        }}
        className="min-h-20"
      />
      <div className="flex items-center gap-2">
        <span id={`${id}-left`} className={`text-xs ${left < 100 ? 'text-destructive' : 'text-muted-foreground'}`}>
          {left < 200 ? interpolate(m.charactersLeft, { count: formatFullNumber(left, lang) }) : ''}
        </span>
        <div className="ms-auto flex gap-2">
          {onDone && (
            <Button type="button" variant="ghost" size="sm" className="rounded-full" onClick={onDone}>
              {m.cancel}
            </Button>
          )}
          <Button type="submit" size="sm" className="rounded-full" disabled={pending || !body.trim()}>
            {pending ? m.posting : parentId ? m.reply : m.post}
          </Button>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}

function Comment({
  comment,
  targetType,
  targetId,
  context,
}: {
  comment: CommentResponse;
  targetType: TargetType;
  targetId: string;
  context: Context;
}) {
  const [replying, setReplying] = useState(false);
  const { me } = useRole();
  const isTopLevel = !comment.parentId;

  return (
    <article className="grid gap-3">
      <CommentBody comment={comment} context={context} onReply={isTopLevel && me ? () => setReplying(true) : undefined} />
      {(comment.replies.length > 0 || replying) && (
        <div className="grid gap-4 border-s-2 ps-4 ms-4 sm:ms-5">
          {comment.replies.length > 0 && (
            <ol role="list" className="grid gap-4">
              {comment.replies.map((reply) => (
                <li key={reply.id}>
                  <CommentBody comment={reply} context={context} />
                </li>
              ))}
            </ol>
          )}
          {replying && (
            <Composer
              targetType={targetType}
              targetId={targetId}
              parentId={comment.id}
              context={context}
              autoFocus
              onDone={() => setReplying(false)}
            />
          )}
        </div>
      )}
    </article>
  );
}

function CommentBody({ comment, context, onReply }: { comment: CommentResponse; context: Context; onReply?: () => void }) {
  const { lang, messages, contentAuthorId } = context;
  const m = messages.comments;
  const mm = messages.moderation;
  const { me, canModerate } = useRole();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [modAction, setModAction] = useState<'remove' | 'restore' | null>(null);
  const [reporting, setReporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mine = !!me && comment.author?.id === me.id;
  const visible = comment.status === 'VISIBLE';
  const author = comment.author;

  const remove = async () => {
    try {
      const { error: failure, response } = await deleteComment({ path: { id: comment.id } });
      if (!response?.ok) setError(problemMessage(asProblem(failure), response?.status, messages.problems));
      await context.refresh();
    } catch {
      setError(messages.problems.unexpected);
    }
  };

  return (
    <div className="flex gap-3">
      {author ? (
        <Link href={`/${lang}/u/${author.username}`} tabIndex={-1} aria-hidden className="shrink-0">
          <ContributorAvatar contributor={author} locale={lang} className="size-8 text-xs" />
        </Link>
      ) : (
        <ContributorAvatar contributor={undefined} locale={lang} className="size-8 shrink-0 text-xs" />
      )}
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
          {author ? (
            <Link href={`/${lang}/u/${author.username}`} dir="auto" className="font-medium hover:underline">
              {author.displayName}
            </Link>
          ) : (
            <span className="font-medium text-muted-foreground">—</span>
          )}
          {author && author.id === contentAuthorId && (
            <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium">{m.author}</span>
          )}
          {comment.authorVote && <VoteBadge vote={comment.authorVote} messages={m} />}
          <span className="text-xs text-muted-foreground">
            <RelativeTime
              dateTime={comment.createdAt}
              locale={lang}
              absolute={formatAbsoluteDate(comment.createdAt, lang)}
              relativeStyle={toRelativeTimeStyle(messages.time.relativeStyle)}
            />
            {comment.edited && visible && ` · ${m.edited}`}
          </span>
        </p>

        {editing ? (
          <EditForm comment={comment} context={context} onDone={() => setEditing(false)} />
        ) : visible ? (
          <p dir="auto" className="mt-1 text-sm leading-relaxed break-words whitespace-pre-wrap">
            {comment.body}
          </p>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground italic">
            {comment.status === 'DELETED'
              ? m.deleted
              : comment.removedReason
                ? interpolate(m.removedReason, { reason: comment.removedReason })
                : m.removed}
          </p>
        )}

        {!editing && (
          <div className="mt-1 flex items-center gap-1">
            {onReply && visible && (
              <Button variant="ghost" size="sm" className="h-8 rounded-full px-3 text-xs" onClick={onReply}>
                {m.reply}
              </Button>
            )}
            {(mine || canModerate || (me && visible)) && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm" className="rounded-full" aria-label={m.actions}>
                    <DotsThreeIcon aria-hidden weight="bold" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {mine && visible && (
                    <DropdownMenuItem onSelect={() => setEditing(true)}>
                      <PencilSimpleIcon aria-hidden />
                      {m.edit}
                    </DropdownMenuItem>
                  )}
                  {mine && comment.status !== 'DELETED' && (
                    <DropdownMenuItem onSelect={() => setConfirmDelete(true)}>
                      <TrashIcon aria-hidden />
                      {m.delete}
                    </DropdownMenuItem>
                  )}
                  {!mine && visible && (
                    <DropdownMenuItem onSelect={() => setReporting(true)}>
                      <FlagIcon aria-hidden />
                      {messages.community.report}
                    </DropdownMenuItem>
                  )}
                  {canModerate && visible && (
                    <DropdownMenuItem onSelect={() => setModAction('remove')}>
                      <TrashIcon aria-hidden />
                      {m.remove}
                    </DropdownMenuItem>
                  )}
                  {canModerate && comment.status === 'REMOVED' && (
                    <DropdownMenuItem onSelect={() => setModAction('restore')}>
                      <ArrowCounterClockwiseIcon aria-hidden />
                      {m.restore}
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>

      {/* Outside the menu, which unmounts its content when it closes. */}
      {reporting && (
        <ReportDialog targetType="COMMENT" targetId={comment.id} messages={messages} onClose={() => setReporting(false)} />
      )}
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{m.deleteConfirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>{m.deleteConfirmBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{m.cancel}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => void remove()}>
              {m.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <ReasonDialog
        open={modAction !== null}
        onOpenChange={(open) => !open && setModAction(null)}
        title={interpolate(modAction === 'restore' ? mm.restoreTitle : mm.removeTitle, { target: messages.community.targets.COMMENT })}
        body={modAction === 'restore' ? mm.restoreBody : mm.removeBody}
        destructive={modAction === 'remove'}
        messages={mm}
        onConfirm={async (reason) => {
          const failure = await (modAction === 'restore' ? moderate.restore : moderate.remove)(
            'COMMENT',
            comment.id,
            reason,
            messages.problems,
          );
          if (!failure) await context.refresh();
          return failure;
        }}
      />
    </div>
  );
}

function VoteBadge({ vote, messages: m }: { vote: 'UP' | 'DOWN'; messages: CommunityMessages['comments'] }) {
  const Icon = vote === 'UP' ? ArrowFatUpIcon : ArrowFatDownIcon;
  const label = vote === 'UP' ? m.votedUp : m.votedDown;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-xs ${
        vote === 'UP' ? 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300' : 'bg-rose-500/10 text-rose-800 dark:text-rose-300'
      }`}
    >
      <Icon aria-hidden weight="fill" className="size-3" />
      {label}
    </span>
  );
}

function EditForm({ comment, context, onDone }: { comment: CommentResponse; context: Context; onDone: () => void }) {
  const { messages } = context;
  const m = messages.comments;
  const id = useId();
  const [body, setBody] = useState(comment.body ?? '');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!body.trim()) return;
    setPending(true);
    try {
      const { error: failure, response } = await editComment({ path: { id: comment.id }, body: { body: body.trim() } });
      if (response?.ok) {
        await context.refresh();
        onDone();
      } else {
        setError(problemMessage(asProblem(failure), response?.status, messages.problems));
      }
    } catch {
      setError(messages.problems.unexpected);
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-1 grid gap-2">
      <label htmlFor={id} className="sr-only">
        {m.label}
      </label>
      <Textarea
        id={id}
        dir="auto"
        autoFocus
        value={body}
        maxLength={COMMENT_MAX}
        onChange={(event) => setBody(event.target.value)}
        onKeyDown={(event) => event.key === 'Escape' && onDone()}
        className="min-h-20"
      />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" className="rounded-full" onClick={onDone}>
          {m.cancel}
        </Button>
        <Button type="submit" size="sm" className="rounded-full" disabled={pending || !body.trim()}>
          {m.save}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
