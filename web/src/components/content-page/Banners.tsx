import { EyeSlashIcon, PencilSimpleLineIcon } from '@phosphor-icons/react/ssr';
import type { ReactNode } from 'react';

import type { Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';

// Notices at the top of a content page that only its author (and moderators) can see. No hooks: shared.

function Banner({ icon, title, body, tone }: { icon: ReactNode; title: string; body: string; tone: 'danger' | 'info' }) {
  return (
    <div
      role="note"
      className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm ${
        tone === 'danger' ? 'border-destructive/30 bg-destructive/10' : 'border-amber-500/40 bg-amber-500/10'
      }`}
    >
      <span aria-hidden className="mt-0.5 shrink-0">
        {icon}
      </span>
      <div>
        <p className="font-semibold" dir="auto">
          {title}
        </p>
        <p className="text-muted-foreground">{body}</p>
      </div>
    </div>
  );
}

export function RemovedBanner({ reason, messages: m }: { reason?: string; messages: Messages['moderation'] }) {
  return (
    <Banner
      tone="danger"
      icon={<EyeSlashIcon className="size-5" />}
      title={reason ? interpolate(m.removedBannerReason, { reason }) : m.removedBanner}
      body={m.removedBannerHint}
    />
  );
}

export function DraftBanner({ messages: m }: { messages: Messages['contentPage'] }) {
  return <Banner tone="info" icon={<PencilSimpleLineIcon className="size-5" />} title={m.draftTitle} body={m.draftBody} />;
}
