'use client';

// Client Component: the URL and website blocklist (GET/POST/DELETE /moderation/blocklist).

import { PlusIcon, XIcon } from '@phosphor-icons/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { RelativeTime } from '@/components/common/RelativeTime';
import { ReasonDialog } from '@/components/moderation/ReasonDialog';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/i18n/config';
import { interpolate } from '@/i18n/interpolate';
import { getBlocklist, unblockUrlOrHost, type BlockEntryResponse } from '@/lib/api/generated';
import { asProblem, problemMessage } from '@/lib/api/problem';
import { formatAbsoluteDate, toRelativeTimeStyle } from '@/lib/format/date';

import { BlockDialog } from './BlockDialog';
import type { StaffMessages } from './messages';

export function Blocklist({ lang, messages }: { lang: Locale; messages: StaffMessages }) {
  const m = messages.staff;
  const queryClient = useQueryClient();
  const list = useQuery({ queryKey: ['moderation', 'blocklist'], queryFn: async () => (await getBlocklist({ throwOnError: true })).data });
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<BlockEntryResponse | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['moderation'] });

  return (
    <div className="grid gap-4">
      <Button className="w-fit gap-1.5 rounded-full" onClick={() => setAdding(true)}>
        <PlusIcon aria-hidden />
        {m.blockTitle}
      </Button>
      {list.isPending && <p className="text-muted-foreground">{m.loading}</p>}
      {list.isError && <p role="alert" className="text-destructive">{m.error}</p>}
      {list.data?.length === 0 && <p className="py-8 text-muted-foreground">{m.blocklistEmpty}</p>}
      <ul role="list" className="grid gap-2">
        {list.data?.map((entry) => (
          <li key={`${entry.kind}-${entry.value}`} className="flex flex-wrap items-center gap-3 rounded-xl border p-3">
            <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium">{m.kinds[entry.kind]}</span>
            <div className="min-w-0 flex-1">
              <p dir="ltr" className="truncate text-start font-medium">
                {entry.value}
              </p>
              <p dir="auto" className="text-sm text-muted-foreground">
                {entry.reason} ·{' '}
                <RelativeTime
                  dateTime={entry.createdAt}
                  locale={lang}
                  absolute={formatAbsoluteDate(entry.createdAt, lang)}
                  relativeStyle={toRelativeTimeStyle(messages.time.relativeStyle)}
                />
              </p>
            </div>
            <Button variant="ghost" size="sm" className="gap-1.5 rounded-full" onClick={() => setRemoving(entry)}>
              <XIcon aria-hidden />
              {m.unblock}
            </Button>
          </li>
        ))}
      </ul>
      {adding && <BlockDialog initial={{ kind: 'HOST', value: '' }} messages={messages} onClose={() => setAdding(false)} onDone={() => void refresh()} />}
      <ReasonDialog
        open={!!removing}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={interpolate(m.unblockTitle, { value: removing?.value ?? '' })}
        body={m.unblockBody}
        confirmLabel={m.unblock}
        messages={messages.moderation}
        onConfirm={async (reason) => {
          if (!removing) return null;
          try {
            const { error, response } = await unblockUrlOrHost({ body: { kind: removing.kind, value: removing.value, reason } });
            if (!response?.ok) return problemMessage(asProblem(error), response?.status, messages.problems);
            await refresh();
            return null;
          } catch {
            return messages.problems.unexpected;
          }
        }}
      />
    </div>
  );
}
