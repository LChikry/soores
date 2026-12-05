// The top of every content page (resource, guide, path): subject, title, byline, the level span, the facts, the
// thumbnail and the action bar. No hooks and no server-only imports, so the client fallback for removed content and
// drafts (PrivateContent) renders the same markup.

import { BookOpenTextIcon, LinkSimpleIcon, PathIcon } from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { ContributorAvatar } from '@/components/content/ContributorAvatar';
import { SubscribeButton } from '@/components/notifications/SubscribeButton';
import { ThumbnailImage } from '@/components/content/ThumbnailImage';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';
import { richText } from '@/i18n/rich';
import type { EntryLevel, ExitLevel } from '@/lib/api/types';
import { formatAbsoluteDate } from '@/lib/format/date';
import { hueStyle } from '@/lib/format/hue';

import { LevelSpan } from './LevelSpan';

export type Fact = { label: string; value: ReactNode };

const typeIcons = { resource: LinkSimpleIcon, guide: BookOpenTextIcon, path: PathIcon };

export function ContentHeader({
  type,
  title,
  titleLang,
  subject,
  author,
  createdAt,
  updatedAt,
  thumbnailUrl,
  thumbnailFallback,
  entryLevel,
  exitLevel,
  facts,
  banner,
  actions,
  lang,
  dict,
}: {
  type: 'resource' | 'guide' | 'path';
  title: string;
  titleLang?: string;
  subject?: { id: string; name: string } | null;
  author?: { username: string; displayName: string; id: string; avatarUrl?: string } | null;
  createdAt: string;
  updatedAt?: string;
  thumbnailUrl?: string;
  thumbnailFallback?: string; // shown on the tinted placeholder (the host, "3 items")
  entryLevel?: EntryLevel;
  exitLevel?: ExitLevel;
  facts: Fact[];
  banner?: ReactNode; // removed or draft notice
  actions: ReactNode;
  lang: Locale;
  dict: Messages;
}) {
  const m = dict.contentPage;
  const TypeIcon = typeIcons[type];
  const hue = hueStyle(subject?.id ?? title);
  const added = formatAbsoluteDate(createdAt, lang);
  const updated = updatedAt && updatedAt.slice(0, 10) !== createdAt.slice(0, 10) ? formatAbsoluteDate(updatedAt, lang) : null;

  return (
    <header style={hue} className="grid gap-6">
      {banner}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,22rem)] lg:gap-10">
        <div className="grid min-w-0 content-start gap-4">
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-0.5 font-medium">
              <TypeIcon aria-hidden className="size-4" />
              {dict.contentType[type]}
            </span>
            {subject && (
              <Link
                href={`/${lang}/search?subject=${subject.id}`}
                dir="auto"
                className="tint-ink rounded font-medium hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {subject.name}
              </Link>
            )}
            {subject && <SubscribeButton subjectId={subject.id} subjectName={subject.name} lang={lang} messages={dict.notifications} compact />}
          </p>

          <h1 dir="auto" lang={titleLang} className="max-w-[32ch] text-3xl leading-[1.15] font-semibold tracking-tight text-balance md:text-4xl">
            {title}
          </h1>

          <p className="flex items-center gap-2.5 text-sm text-muted-foreground">
            {author ? (
              <>
                <Link href={`/${lang}/u/${author.username}`} tabIndex={-1} aria-hidden>
                  <ContributorAvatar contributor={author} locale={lang} className="size-7 text-[11px]" />
                </Link>
                <span>
                  {richText(m.addedByOn, {
                    name: (
                      <Link href={`/${lang}/u/${author.username}`} dir="auto" className="font-medium text-foreground hover:underline">
                        {author.displayName}
                      </Link>
                    ),
                    date: added,
                  })}
                  {updated && <> {interpolate(m.updatedOn, { date: updated })}</>}
                </span>
              </>
            ) : (
              <span>{interpolate(m.addedOn, { date: added })}</span>
            )}
          </p>

          {entryLevel && exitLevel && (
            <div className="max-w-xl pt-2">
              <LevelSpan entry={entryLevel} exit={exitLevel} levels={dict.level} label={dict.card.levelRange} />
            </div>
          )}

          {facts.length > 0 && (
            <dl className="flex flex-wrap gap-x-8 gap-y-3 pt-1 text-sm">
              {facts.map((fact) => (
                <div key={fact.label} className="grid gap-0.5">
                  <dt className="text-muted-foreground">{fact.label}</dt>
                  <dd className="font-medium">{fact.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        <div className="tint-surface relative order-first aspect-video overflow-hidden rounded-2xl ring-1 ring-foreground/5 lg:order-none">
          <div aria-hidden className="tint-ink absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center">
            <TypeIcon className="size-8 opacity-70" />
            {thumbnailFallback && <span className="line-clamp-2 text-lg font-semibold">{thumbnailFallback}</span>}
          </div>
          {thumbnailUrl && <ThumbnailImage src={thumbnailUrl} priority />}
        </div>
      </div>
      {actions}
    </header>
  );
}

/** A heading and its content: the body sections under the header. */
export function ContentSection({ id, title, children, aside }: { id: string; title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={id} className="text-xl font-semibold tracking-tight">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** The column every content page uses. */
export function ContentPageLayout({ header, children }: { header: ReactNode; children: ReactNode }) {
  return (
    <article className="mx-auto grid max-w-6xl gap-12 pb-8">
      {header}
      <div className="grid max-w-3xl gap-12">{children}</div>
    </article>
  );
}

export function ContentPageSkeleton() {
  return (
    <div aria-hidden className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="grid content-start gap-4">
        <div className="h-5 w-40 animate-pulse rounded bg-muted" />
        <div className="h-10 w-4/5 animate-pulse rounded bg-muted" />
        <div className="h-4 w-60 animate-pulse rounded bg-muted" />
        <div className="h-8 w-full max-w-xl animate-pulse rounded bg-muted" />
      </div>
      <div className="order-first aspect-video animate-pulse rounded-2xl bg-muted lg:order-none" />
    </div>
  );
}
