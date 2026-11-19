'use client';

// Client Component: the frame both builders share: heading, save status, Publish (or View page once published),
// and the reasons publishing failed, shown above the form and next to each field.

import { ArrowSquareOutIcon, CheckCircleIcon, CloudSlashIcon, WarningIcon } from '@phosphor-icons/react';
import Link from 'next/link';
import { useEffect, useRef, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import type { SaveStatus } from '@/lib/curation/useAutosave';

import type { BuilderMessages } from './messages';

export function BuilderFrame({
  heading,
  status,
  published,
  publishing,
  onPublish,
  onReload,
  pageHref,
  publishErrors,
  messages,
  children,
}: {
  heading: string;
  status: SaveStatus;
  published: boolean;
  publishing: boolean;
  onPublish: () => void;
  onReload: () => void;
  pageHref: string;
  publishErrors: string[];
  messages: BuilderMessages;
  children: ReactNode;
}) {
  const m = messages.builder;
  const errorsRef = useRef<HTMLDivElement>(null);
  const errorKey = publishErrors.join('|');
  // A failed publish: bring the reasons into view (the button may be far below).
  useEffect(() => {
    if (errorKey) errorsRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [errorKey]);
  const icon =
    status === 'saved' ? (
      <CheckCircleIcon aria-hidden className="size-4 text-emerald-600" />
    ) : status === 'offline' ? (
      <CloudSlashIcon aria-hidden className="size-4" />
    ) : status === 'invalid' || status === 'error' || status === 'stale' ? (
      <WarningIcon aria-hidden className="size-4 text-destructive" />
    ) : null;

  return (
    <div className="mx-auto grid max-w-3xl grid-cols-1 gap-8 pb-16">
      <div className="sticky top-[7.25rem] z-30 -mx-4 grid gap-2 border-b bg-background/95 px-4 py-3 backdrop-blur md:top-16 md:mx-0 md:rounded-b-2xl md:px-0">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="me-auto text-xl font-semibold tracking-tight">{heading}</h1>
          {/* Read out when it changes, without moving the focus. */}
          <p role="status" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            {icon}
            {status !== 'stale' && m.status[status]}
          </p>
          {published ? (
            <Button asChild variant="outline" className="rounded-full">
              <Link href={pageHref}>
                {m.viewPage}
                <ArrowSquareOutIcon aria-hidden className="rtl:-scale-x-100" />
              </Link>
            </Button>
          ) : (
            <Button className="rounded-full px-6" disabled={publishing || status === 'stale'} onClick={onPublish}>
              {publishing ? m.publishing : m.publish}
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">{published ? m.publishedNote : m.draftNote}</p>
      </div>

      {status === 'stale' && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm">
          <p className="flex-1">{m.status.stale}</p>
          <Button variant="outline" className="rounded-full" onClick={onReload}>
            {m.reload}
          </Button>
        </div>
      )}

      {publishErrors.length > 0 && (
        <div ref={errorsRef} role="alert" className="scroll-mt-40 rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm">
          <p className="font-semibold">{m.publishErrors}</p>
          <ul className="mt-2 list-disc ps-5">
            {publishErrors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      {children}
    </div>
  );
}

/** A titled group of fields inside a builder. */
export function BuilderSection({ id, title, hint, children }: { id: string; title: string; hint?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid grid-cols-1 gap-4">
      <div>
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}
