'use client';

// Client Component: moderator tools on a content page, shown only to moderators and administrators (the API checks
// every action anyway). The page HTML is cached for everyone, so the toolbar reads the item's current state itself.

import { PencilSimpleIcon, ProhibitIcon, ShieldCheckIcon, TrashIcon, ArrowCounterClockwiseIcon } from '@phosphor-icons/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';

import type { CommunityMessages, TargetType } from '@/components/community/messages';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { interpolate } from '@/i18n/interpolate';
import { getGuide, getPath, getResource } from '@/lib/api/generated';
import { useRole } from '@/lib/auth/roles';

import { moderate } from './actions';
import { ReasonDialog } from './ReasonDialog';
import { ResourceMetadataDialog, type MetadataMessages } from './ResourceMetadataDialog';

type Action = 'remove' | 'restore' | 'ban' | 'edit';

async function currentState(type: TargetType, id: string): Promise<{ visible: boolean; removedReason?: string }> {
  const path = { id };
  if (type === 'RESOURCE') {
    const { data } = await getResource({ path, throwOnError: true });
    return { visible: data.status === 'VISIBLE', removedReason: data.removedReason };
  }
  const { data } = type === 'GUIDE' ? await getGuide({ path, throwOnError: true }) : await getPath({ path, throwOnError: true });
  return { visible: data.status !== 'REMOVED', removedReason: data.removedReason };
}

export function ModeratorToolbar(props: {
  targetType: TargetType;
  targetId: string;
  author?: { id: string; displayName: string };
  messages: CommunityMessages;
  metadataMessages?: MetadataMessages; // resources only: enables "Edit details"
}) {
  const { canModerate } = useRole();
  return canModerate ? <Toolbar {...props} /> : null;
}

function Toolbar({
  targetType,
  targetId,
  author,
  messages,
  metadataMessages,
}: {
  targetType: TargetType;
  targetId: string;
  author?: { id: string; displayName: string };
  messages: CommunityMessages;
  metadataMessages?: MetadataMessages;
}) {
  const m = messages.moderation;
  const router = useRouter();
  const queryClient = useQueryClient();
  const checkbox = useId();
  const [action, setAction] = useState<Action | null>(null);
  const [removeAll, setRemoveAll] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const stateKey = ['moderation-state', targetType, targetId];
  const state = useQuery({ queryKey: stateKey, queryFn: () => currentState(targetType, targetId) });
  const target = messages.community.targets[targetType];

  const after = async (failure: string | null) => {
    if (!failure) {
      setNotice(m.done);
      await queryClient.invalidateQueries({ queryKey: stateKey });
      router.refresh();
    }
    return failure;
  };
  const close = (open: boolean) => !open && setAction(null);

  return (
    <div role="group" aria-label={m.toolbar} className="flex flex-wrap items-center gap-2 rounded-2xl border border-dashed px-3 py-2">
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <ShieldCheckIcon aria-hidden className="size-4" />
        {m.toolbar}
      </span>
      {state.data &&
        (state.data.visible ? (
          <Button size="sm" variant="ghost" className="gap-1.5 rounded-full" onClick={() => setAction('remove')}>
            <TrashIcon aria-hidden />
            {m.remove}
          </Button>
        ) : (
          <Button size="sm" variant="ghost" className="gap-1.5 rounded-full" onClick={() => setAction('restore')}>
            <ArrowCounterClockwiseIcon aria-hidden />
            {m.restore}
          </Button>
        ))}
      {metadataMessages && (
        <Button size="sm" variant="ghost" className="gap-1.5 rounded-full" onClick={() => setAction('edit')}>
          <PencilSimpleIcon aria-hidden />
          {m.editMetadata}
        </Button>
      )}
      {author && (
        <Button size="sm" variant="ghost" className="gap-1.5 rounded-full text-destructive" onClick={() => setAction('ban')}>
          <ProhibitIcon aria-hidden />
          {m.banAuthor}
        </Button>
      )}
      <span role="status" className="text-xs text-muted-foreground">
        {notice}
      </span>

      <ReasonDialog
        open={action === 'remove'}
        onOpenChange={close}
        title={interpolate(m.removeTitle, { target })}
        body={m.removeBody}
        confirmLabel={m.remove}
        destructive
        messages={m}
        onConfirm={async (reason) => after(await moderate.remove(targetType, targetId, reason, messages.problems))}
      />
      <ReasonDialog
        open={action === 'restore'}
        onOpenChange={close}
        title={interpolate(m.restoreTitle, { target })}
        body={m.restoreBody}
        confirmLabel={m.restore}
        messages={m}
        onConfirm={async (reason) => after(await moderate.restore(targetType, targetId, reason, messages.problems))}
      />
      {author && (
        <ReasonDialog
          open={action === 'ban'}
          onOpenChange={close}
          title={interpolate(m.banTitle, { name: author.displayName })}
          body={m.banBody}
          confirmLabel={m.banAuthor}
          destructive
          messages={m}
          onConfirm={async (reason) => after(await moderate.ban(author.id, reason, removeAll, messages.problems))}
        >
          <div className="flex items-center gap-2">
            <Checkbox id={checkbox} checked={removeAll} onCheckedChange={(checked) => setRemoveAll(checked === true)} />
            <Label htmlFor={checkbox} className="font-normal">
              {m.removeContent}
            </Label>
          </div>
        </ReasonDialog>
      )}
      {metadataMessages && action === 'edit' && (
        <ResourceMetadataDialog
          resourceId={targetId}
          messages={messages}
          metadataMessages={metadataMessages}
          onClose={() => setAction(null)}
          onSaved={() => void after(null)}
        />
      )}
    </div>
  );
}
