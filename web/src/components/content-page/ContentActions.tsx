'use client';

// Client Component: the action bar of a content page. Everything here depends on who is looking (their vote, their
// role, whether they wrote it), which only the browser knows; the rest of the page is the same HTML for everyone.

import { ChatCircleIcon, PencilSimpleIcon, TrashIcon } from '@phosphor-icons/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';

import type { CommunityMessages, TargetType } from '@/components/community/messages';
import { ReportButton } from '@/components/community/ReportDialog';
import { ShareMenu } from '@/components/community/ShareMenu';
import { VoteControl } from '@/components/community/VoteControl';
import { ModeratorToolbar } from '@/components/moderation/ModeratorToolbar';
import type { MetadataMessages } from '@/components/moderation/ResourceMetadataDialog';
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
import { deleteGuide, deletePath } from '@/lib/api/generated';
import { asProblem, problemMessage } from '@/lib/api/problem';
import { useRole } from '@/lib/auth/roles';

export type ContentActionsMessages = CommunityMessages & { contentPage: Messages['contentPage'] };

export function ContentActions({
  targetType,
  targetId,
  title,
  author,
  primary,
  editHref,
  metadataMessages,
  lang,
  messages,
}: {
  targetType: TargetType;
  targetId: string;
  title: string;
  author?: { id: string; displayName: string };
  primary?: ReactNode; // "Open on {host}"
  editHref?: string; // guides and paths: the builder
  metadataMessages?: MetadataMessages; // resources: moderators can edit details
  lang: Locale;
  messages: ContentActionsMessages;
}) {
  const m = messages.contentPage;
  const { me, canModerate } = useRole();
  const mine = !!me && me.id === author?.id;

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <VoteControl targetType={targetType} targetId={targetId} authorId={author?.id} lang={lang} messages={messages} />
        <Button asChild variant="ghost" className="h-10 gap-2 rounded-full">
          <a href="#comments">
            <ChatCircleIcon aria-hidden />
            {m.comments}
          </a>
        </Button>
        <ShareMenu title={title} messages={messages.community} />
        {!mine && <ReportButton targetType={targetType} targetId={targetId} lang={lang} messages={messages} />}
        {editHref && (mine || canModerate) && <OwnerTools targetType={targetType} targetId={targetId} editHref={editHref} lang={lang} messages={messages} />}
        {primary && <div className="w-full sm:ms-auto sm:w-auto">{primary}</div>}
      </div>
      <ModeratorToolbar
        targetType={targetType}
        targetId={targetId}
        author={mine ? undefined : author}
        messages={messages}
        metadataMessages={metadataMessages}
      />
    </div>
  );
}

function OwnerTools({
  targetType,
  targetId,
  editHref,
  lang,
  messages,
}: {
  targetType: TargetType;
  targetId: string;
  editHref: string;
  lang: Locale;
  messages: ContentActionsMessages;
}) {
  const m = messages.contentPage;
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    try {
      const call = targetType === 'GUIDE' ? deleteGuide : deletePath;
      const { error: failure, response } = await call({ path: { id: targetId } });
      if (response?.ok) router.push(`/${lang}/me`);
      else setError(problemMessage(asProblem(failure), response?.status, messages.problems));
    } catch {
      setError(messages.problems.unexpected);
    }
  };

  return (
    <>
      <Button asChild variant="ghost" className="h-10 gap-2 rounded-full">
        <Link href={editHref}>
          <PencilSimpleIcon aria-hidden />
          {m.edit}
        </Link>
      </Button>
      <Button variant="ghost" className="h-10 gap-2 rounded-full text-destructive" onClick={() => setConfirm(true)}>
        <TrashIcon aria-hidden />
        {m.delete}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{m.deleteTitle}</AlertDialogTitle>
            <AlertDialogDescription>{m.deleteBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{messages.moderation.cancel}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => void remove()}>
              {m.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
