import { ArrowSquareOutIcon, ArrowRightIcon, WarningIcon } from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { ThumbnailImage } from '@/components/content/ThumbnailImage';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';
import type { ResourceResponse, SubjectResponse, UserSummary } from '@/lib/api/generated';
import { isResourceType } from '@/lib/api/types';
import { formatAbsoluteDate } from '@/lib/format/date';
import { formatDuration } from '@/lib/format/duration';
import { hueStyle } from '@/lib/format/hue';
import { levelRank } from '@/lib/format/level';

import { CopyLinkButton } from './CopyLinkButton';

// Server Component: the whole page is HTML from the server (FR-CNT-01). Only the
// thumbnail's error fallback and the copy button run in the browser.

type ResourceDetailProps = {
  resource: ResourceResponse;
  subject: SubjectResponse | null;
  contributor: UserSummary | null;
  lang: Locale;
  dict: Messages;
};

export function ResourceDetail({ resource, subject, contributor, lang, dict }: ResourceDetailProps) {
  const m = dict.resource;
  // Ids unique per resource: Next.js keeps the previous page in the DOM (hidden) for Back, and it may be
  // another resource page with the same headings.
  const prerequisitesId = `prerequisites-${resource.id}`;
  const detailsId = `details-${resource.id}`;
  const languageNames = new Intl.DisplayNames([lang], { type: 'language' });
  // French and Arabic name languages in lowercase ("anglais"); a detail value starts with a capital.
  const languageName = (code: string) => {
    const name = languageNames.of(code) ?? code;
    return name.charAt(0).toLocaleUpperCase(lang) + name.slice(1);
  };
  const entry = dict.level[`${levelRank(resource.entryLevel)}`];
  const exit = dict.level[`${levelRank(resource.exitLevel)}`];

  const details: [label: string, value: ReactNode][] = [
    [
      m.levels,
      <span key="levels" className="inline-flex items-center gap-1">
        {entry}
        <ArrowRightIcon aria-label="→" className="size-3.5 rtl:-scale-x-100" />
        {exit}
      </span>,
    ],
    [m.purpose, m.purposeValues[resource.materialPurpose]],
    [m.type, isResourceType(resource.resourceType) ? dict.resourceType[resource.resourceType] : resource.resourceType],
  ];
  if (resource.estimatedDurationMinutes != null) {
    details.push([m.duration, formatDuration(resource.estimatedDurationMinutes, dict.duration, lang)]);
  }
  if (resource.language) details.push([m.language, languageName(resource.language)]);
  if (resource.subtitles.length > 0) {
    details.push([m.subtitles, new Intl.ListFormat(lang).format(resource.subtitles.map(languageName))]);
  }
  if (resource.instructors) details.push([m.instructors, <span key="by" dir="auto">{resource.instructors}</span>]);
  if (resource.provider) details.push([m.provider, <span key="provider" dir="auto">{resource.provider}</span>]);
  details.push([m.host, resource.host]);
  if (resource.lastUpdateAt) details.push([m.lastUpdate, formatAbsoluteDate(resource.lastUpdateAt, lang)]);
  details.push([m.addedBy, <span key="contributor" dir="auto">{contributor?.displayName ?? dict.card.deletedAccount}</span>]);
  details.push([m.addedOn, formatAbsoluteDate(resource.createdAt, lang)]);

  return (
    <article className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0">
        {subject && (
          // The subject has no page of its own yet: plain text, not a link.
          <p className="mb-2 text-sm font-medium text-muted-foreground" dir="auto">
            {subject.name}
          </p>
        )}
        <h1 dir="auto" lang={resource.language} className="text-2xl leading-tight font-semibold tracking-tight md:text-3xl">
          {resource.title}
        </h1>

        <div
          className="tint-surface relative mt-5 aspect-video overflow-hidden rounded-2xl ring-1 ring-foreground/5"
          style={hueStyle(resource.subjectId)}
        >
          <div aria-hidden className="tint-ink absolute inset-0 flex items-center justify-center text-xl font-semibold">
            {resource.host}
          </div>
          {resource.thumbnailUrl && <ThumbnailImage src={resource.thumbnailUrl} />}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button asChild className="h-10 gap-2 rounded-full px-5">
            {/* noopener: the opened site can't script this tab; noreferrer: it isn't told where the visitor came from. */}
            <a href={resource.url} target="_blank" rel="noopener noreferrer">
              {interpolate(m.openOn, { host: resource.host })}
              <ArrowSquareOutIcon aria-hidden className="rtl:-scale-x-100" />
              <span className="sr-only">{m.opensNewTab}</span>
            </a>
          </Button>
          <CopyLinkButton label={m.share} copiedLabel={m.copied} />
        </div>

        {!resource.urlValid && (
          <p className="mt-4 flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm">
            <WarningIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
            {m.unreachable}
          </p>
        )}

        {resource.description && (
          <p dir="auto" lang={resource.language} className="mt-6 leading-relaxed whitespace-pre-line text-foreground/90">
            {resource.description}
          </p>
        )}

        <section aria-labelledby={prerequisitesId} className="mt-8">
          <h2 id={prerequisitesId} className="mb-3 text-lg font-semibold">
            {m.prerequisites}
          </h2>
          {resource.prerequisites.length === 0 ? (
            <p className="text-muted-foreground">{m.noPrerequisites}</p>
          ) : (
            <ul role="list" className="grid gap-2 sm:grid-cols-2">
              {resource.prerequisites.map((prerequisite) => (
                <li key={prerequisite.id}>
                  <Link
                    href={`/${lang}/resources/${prerequisite.id}`}
                    className="flex items-center gap-3 rounded-xl p-2 ring-1 ring-border transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span
                      aria-hidden
                      className="tint-surface relative aspect-video w-24 shrink-0 overflow-hidden rounded-lg"
                      style={hueStyle(prerequisite.id)}
                    >
                      {prerequisite.thumbnailUrl && <ThumbnailImage src={prerequisite.thumbnailUrl} />}
                    </span>
                    <span dir="auto" className="line-clamp-2 text-sm font-medium">
                      {prerequisite.title}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <aside aria-labelledby={detailsId} className="h-fit rounded-2xl p-5 ring-1 ring-border lg:sticky lg:top-24">
        <h2 id={detailsId} className="mb-4 text-lg font-semibold">
          {m.details}
        </h2>
        <dl className="grid gap-3 text-sm">
          {details.map(([label, value]) => (
            <div key={label} className="grid grid-cols-[8rem_1fr] gap-2">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="min-w-0 break-words">{value}</dd>
            </div>
          ))}
        </dl>
      </aside>
    </article>
  );
}

/** What the page shows while the resource streams in. Hidden from screen readers. */
export function ResourceDetailSkeleton() {
  return (
    <div aria-hidden className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div>
        <div className="mb-3 h-4 w-32 animate-pulse rounded bg-muted" />
        <div className="h-8 w-4/5 animate-pulse rounded bg-muted" />
        <div className="mt-5 aspect-video animate-pulse rounded-2xl bg-muted" />
      </div>
      <div className="h-80 animate-pulse rounded-2xl bg-muted" />
    </div>
  );
}
