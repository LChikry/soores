'use client';

// Client Component: up/down votes on a resource, guide or path. The count and the visitor's own vote come from
// GET /votes in the browser (the page HTML is the same for everyone). A click updates at once and rolls back if
// the server refuses. The server acknowledges the vote immediately but recomputes the counts a moment later, so
// the optimistic numbers stay and the counts are re-read shortly after.

import { ArrowFatDownIcon, ArrowFatUpIcon } from '@phosphor-icons/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { Locale } from '@/i18n/config';
import { interpolate } from '@/i18n/interpolate';
import { castVote, getVotes, withdrawVote, type VoteSummary } from '@/lib/api/generated';
import { asProblem, problemMessage } from '@/lib/api/problem';
import { useRole } from '@/lib/auth/roles';
import { formatCompactNumber, formatFullNumber } from '@/lib/format/number';

import type { CommunityMessages, TargetType } from './messages';
import { SignInPrompt } from './SignInPrompt';

type Vote = 'UP' | 'DOWN';

/** The summary after the signed-in user's vote changes from `summary.myVote` to `next` (undefined = withdrawn). */
export function applyVote(summary: VoteSummary, next: Vote | undefined): VoteSummary {
  let { upvotes, downvotes } = summary;
  if (summary.myVote === 'UP') upvotes--;
  if (summary.myVote === 'DOWN') downvotes--;
  if (next === 'UP') upvotes++;
  if (next === 'DOWN') downvotes++;
  return { ...summary, upvotes, downvotes, netVotes: upvotes - downvotes, myVote: next };
}

/** The query key of GET /votes for a target. myVote belongs to whoever is signed in, so the user is part of it. */
export function votesQueryKey(targetType: TargetType, targetId: string, userId: string | undefined) {
  return ['votes', targetType, targetId, userId ?? 'visitor'] as const;
}

/** GET /votes for a target, shared by the vote buttons and the comments heading (one request, one cache entry). */
export function useVoteSummary(targetType: TargetType, targetId: string) {
  const { me } = useRole();
  const queryKey = votesQueryKey(targetType, targetId, me?.id);
  const query = useQuery({
    queryKey,
    queryFn: async () => (await getVotes({ path: { type: targetType, id: targetId }, throwOnError: true })).data,
    enabled: me !== undefined, // wait until we know who is asking
    staleTime: 30_000,
  });
  return { ...query, queryKey };
}

export function VoteControl({
  targetType,
  targetId,
  authorId,
  initialNetVotes,
  lang,
  messages,
}: {
  targetType: TargetType;
  targetId: string;
  authorId?: string;
  initialNetVotes?: number; // from the card or page, shown until the browser has asked
  lang: Locale;
  messages: CommunityMessages;
}) {
  const m = messages.community;
  const { me } = useRole();
  const queryClient = useQueryClient();
  const [promptOpen, setPromptOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const votes = useVoteSummary(targetType, targetId);
  const { queryKey } = votes;

  const own = !!me && !!authorId && me.id === authorId;

  const vote = useMutation({
    mutationFn: async (next: Vote | undefined) => {
      const path = { type: targetType, id: targetId };
      const result = next ? await castVote({ path, body: { value: next } }) : await withdrawVote({ path });
      if (result.error !== undefined || !result.response?.ok) {
        throw Object.assign(new Error('vote failed'), { problem: asProblem(result.error), status: result.response?.status });
      }
    },
    onMutate: async (next) => {
      setError(null);
      await queryClient.cancelQueries({ queryKey });
      const previous = votes.data;
      if (previous) queryClient.setQueryData(queryKey, applyVote(previous, next));
      return { previous };
    },
    onError: (failure, _next, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
      const { problem, status } = failure as Error & { problem?: ReturnType<typeof asProblem>; status?: number };
      setError(problemMessage(problem ?? {}, status, messages.problems));
    },
    onSuccess: () => {
      // The score is computed asynchronously: read the settled counts in a moment.
      setTimeout(() => void queryClient.invalidateQueries({ queryKey }), 2000);
    },
  });

  const summary = votes.data;
  const net = summary?.netVotes ?? initialNetVotes;
  const myVote = summary?.myVote;

  const click = (value: Vote) => {
    if (!me) {
      setPromptOpen(true);
      return;
    }
    if (own || vote.isPending) return;
    vote.mutate(myVote === value ? undefined : value);
  };

  const button = (value: Vote) => {
    const pressed = myVote === value;
    const Icon = value === 'UP' ? ArrowFatUpIcon : ArrowFatDownIcon;
    const element = (
      <button
        type="button"
        aria-pressed={me ? pressed : undefined}
        aria-disabled={own || undefined}
        aria-label={value === 'UP' ? m.upvote : m.downvote}
        onClick={() => click(value)}
        className={`grid size-9 place-items-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring ${
          own ? 'cursor-not-allowed opacity-50' : 'hover:bg-accent'
        } ${pressed ? (value === 'UP' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400') : ''}`}
      >
        <Icon aria-hidden weight={pressed ? 'fill' : 'regular'} className="size-5" />
      </button>
    );
    if (!own) return element;
    return (
      <Tooltip>
        <TooltipTrigger asChild>{element}</TooltipTrigger>
        <TooltipContent>{m.ownContent}</TooltipContent>
      </Tooltip>
    );
  };

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <div role="group" aria-label={m.votes} className="inline-flex h-10 items-center rounded-full border bg-background px-0.5">
        {button('UP')}
        <span className="min-w-8 text-center text-sm font-semibold tabular-nums" aria-live="polite">
          <span aria-hidden>{net === undefined ? '–' : formatCompactNumber(net, lang)}</span>
          <span className="sr-only">
            {net === undefined ? '' : interpolate(m.netVotes, { count: formatFullNumber(net, lang) })}
          </span>
        </span>
        {button('DOWN')}
      </div>
      {error && (
        <p role="alert" className="max-w-64 text-xs text-destructive">
          {error}
        </p>
      )}
      <SignInPrompt lang={lang} open={promptOpen} onOpenChange={setPromptOpen} messages={m} />
    </div>
  );
}
