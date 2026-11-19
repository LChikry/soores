'use client';

// Client Component: on a profile, its owner gets "Edit profile"; everyone else signed in can report the user.

import { FlagIcon, PencilSimpleIcon } from '@phosphor-icons/react';
import Link from 'next/link';

import type { CommunityMessages } from '@/components/community/messages';
import { ReportButton } from '@/components/community/ReportDialog';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';
import { useRole } from '@/lib/auth/roles';

export function ProfileActions({
  userId,
  lang,
  messages,
  labels,
}: {
  userId: string;
  lang: Locale;
  messages: CommunityMessages;
  labels: Messages['profile'];
}) {
  const { me } = useRole();
  if (me?.id === userId) {
    return (
      <Button asChild variant="outline" className="h-10 gap-2 rounded-full">
        <Link href={`/${lang}/settings`}>
          <PencilSimpleIcon aria-hidden />
          {labels.edit}
        </Link>
      </Button>
    );
  }
  return (
    <ReportButton
      targetType="USER"
      targetId={userId}
      lang={lang}
      messages={messages}
      trigger={(open) => (
        <Button variant="ghost" className="h-10 gap-2 rounded-full" onClick={open}>
          <FlagIcon aria-hidden />
          {labels.reportUser}
        </Button>
      )}
    />
  );
}
