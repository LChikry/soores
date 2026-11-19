import { BookOpenTextIcon } from '@phosphor-icons/react/ssr';
import Link from 'next/link';

import { CommentThread } from '@/components/community/CommentThread';
import { pickCommunityMessages } from '@/components/community/messages';
import { DraftBanner, RemovedBanner } from '@/components/content-page/Banners';
import { ContentActions } from '@/components/content-page/ContentActions';
import { ContentHeader, ContentPageLayout, ContentSection } from '@/components/content-page/ContentHeader';
import { RemovedItem } from '@/components/content-page/MiniCard';
import { AnnotationView } from '@/components/curation/AnnotationView';
import { ThumbnailImage } from '@/components/content/ThumbnailImage';
import { curationFacts, PrerequisiteList, UpdatedBetween } from '@/components/guide/GuideView';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';
import type { ItemView, PathResponse, SubjectResponse } from '@/lib/api/generated';
import { isResourceType } from '@/lib/api/types';
import { effectiveSeconds } from '@/lib/curation/annotations';
import { formatDuration } from '@/lib/format/duration';
import { formatFullNumber } from '@/lib/format/number';
import { hueStyle } from '@/lib/format/hue';

// A path's page on the shared content layout: numbered sections (a path is a sequence, so the numbers carry
// meaning), each item a row with its thumbnail, type, duration and what to use from it. No hooks: shared.

export function PathView({ path, subject, lang, dict }: { path: PathResponse; subject: SubjectResponse | null; lang: Locale; dict: Messages }) {
  const p = dict.contentPage;
  const messages = { ...pickCommunityMessages(dict), contentPage: p };
  const author = path.author ? { id: path.author.id, username: path.author.username, displayName: path.author.displayName, avatarUrl: path.author.avatarUrl } : null;
  const title = path.title ?? dict.builder.untitled;
  const itemCount = path.sections.reduce((total, section) => total + section.items.length, 0);
  const banner =
    path.status === 'REMOVED' ? <RemovedBanner reason={path.removedReason} messages={dict.moderation} /> : path.status === 'DRAFT' ? <DraftBanner messages={p} /> : undefined;
  // Items are numbered across sections: where each section's numbering starts.
  const starts = path.sections.map((_, index) => path.sections.slice(0, index).reduce((total, s) => total + s.items.length, 0));

  return (
    <ContentPageLayout
      header={
        <ContentHeader
          type="path"
          title={title}
          subject={subject}
          author={author}
          createdAt={path.publishedAt ?? path.createdAt}
          updatedAt={path.updatedAt}
          thumbnailUrl={path.thumbnailUrl}
          thumbnailFallback={interpolate(p.sectionItems, { count: formatFullNumber(itemCount, lang) })}
          entryLevel={path.entryLevel}
          exitLevel={path.exitLevel}
          facts={curationFacts(path, path.aggregates, itemCount, lang, dict)}
          banner={banner}
          lang={lang}
          dict={dict}
          actions={
            <ContentActions
              targetType="PATH"
              targetId={path.id}
              title={title}
              author={author ?? undefined}
              editHref={`/${lang}/paths/${path.id}/edit`}
              lang={lang}
              messages={messages}
            />
          }
        />
      }
    >
      {path.description && (
        <p dir="auto" className="max-w-[70ch] text-lg leading-relaxed whitespace-pre-line text-foreground/90">
          {path.description}
        </p>
      )}

      <ol className="grid gap-10">
        {path.sections.map((section, index) => {
          const headingId = `section-${section.id}`;
          return (
            <li key={section.id}>
              <section aria-labelledby={headingId} className="grid gap-4">
                <div className="flex items-start gap-4">
                  <span aria-hidden className="tint-surface tint-ink grid size-10 shrink-0 place-items-center rounded-full text-lg font-semibold tabular-nums" style={hueStyle(subject?.id ?? path.id)}>
                    {formatFullNumber(index + 1, lang)}
                  </span>
                  <div className="grid gap-1">
                    <h2 id={headingId} dir="auto" className="text-xl font-semibold tracking-tight">
                      {section.title ? (
                        <>
                          <span className="sr-only">{interpolate(p.section, { number: index + 1 })}: </span>
                          {section.title}
                        </>
                      ) : (
                        interpolate(p.section, { number: index + 1 })
                      )}
                    </h2>
                    {section.description && (
                      <p dir="auto" className="text-muted-foreground">
                        {section.description}
                      </p>
                    )}
                  </div>
                </div>
                <ol className="grid gap-2 border-s-2 ps-4 ms-5">
                  {section.items.map((item, itemIndex) => (
                    <li key={item.id}>
                      <PathItemRow item={item} position={starts[index]! + itemIndex + 1} lang={lang} dict={dict} />
                    </li>
                  ))}
                </ol>
              </section>
            </li>
          );
        })}
      </ol>
      <UpdatedBetween aggregates={path.aggregates} lang={lang} dict={dict} />

      <ContentSection id={`prerequisites-${path.id}`} title={dict.resource.prerequisites}>
        <PrerequisiteList items={path.prerequisites} lang={lang} dict={dict} />
      </ContentSection>

      {path.status !== 'DRAFT' && (
        <CommentThread targetType="PATH" targetId={path.id} contentAuthorId={author?.id} lang={lang} messages={messages} />
      )}
    </ContentPageLayout>
  );
}

function PathItemRow({ item, position, lang, dict }: { item: ItemView; position: number; lang: Locale; dict: Messages }) {
  if (item.removed) return <RemovedItem label={dict.contentPage.removedItem} />;
  const resource = item.resource;
  const guide = item.guide;
  const href = guide ? `/${lang}/guides/${guide.id}` : `/${lang}/resources/${resource?.id}`;
  const title = guide?.title ?? resource?.title ?? '';
  const thumbnail = guide?.thumbnailUrl ?? resource?.thumbnailUrl;
  const range = effectiveSeconds(item.annotation);
  const minutes = range != null ? Math.ceil(range / 60) : (guide?.durationMinutes ?? resource?.durationMinutes);
  const type = guide
    ? dict.contentType.guide
    : isResourceType(resource?.resourceType)
      ? dict.resourceType[resource.resourceType]
      : resource?.resourceType;

  return (
    <div className="flex gap-3 rounded-xl p-2 transition-colors hover:bg-accent/50">
      <Link href={href} tabIndex={-1} aria-hidden className="tint-surface tint-ink relative grid aspect-video w-28 shrink-0 place-items-center overflow-hidden rounded-lg sm:w-36" style={hueStyle(item.id)}>
        {guide && <BookOpenTextIcon className="size-6" />}
        {thumbnail && <ThumbnailImage src={thumbnail} />}
      </Link>
      <div className="grid min-w-0 content-start gap-1">
        <p className="text-xs text-muted-foreground tabular-nums">
          <span className="font-semibold text-foreground">{formatFullNumber(position, lang)}.</span> {type}
          {minutes != null && <> · {formatDuration(minutes, dict.duration, lang)}</>}
          {resource?.host && <> · <bdi dir="ltr">{resource.host}</bdi></>}
        </p>
        <h3 dir="auto" lang={resource?.languageCode} className="leading-snug font-medium">
          <Link href={href} className="hover:underline">
            {title}
          </Link>
        </h3>
        <AnnotationView annotation={item.annotation} resourceType={resource?.resourceType} messages={dict.annotation.view} locale={lang} />
      </div>
    </div>
  );
}
