import { ArrowSquareOutIcon } from '@phosphor-icons/react/ssr';
import Link from 'next/link';

import { CommentThread } from '@/components/community/CommentThread';
import { pickCommunityMessages } from '@/components/community/messages';
import { Markdown } from '@/components/common/Markdown';
import { DraftBanner, RemovedBanner } from '@/components/content-page/Banners';
import { ContentActions } from '@/components/content-page/ContentActions';
import { ContentHeader, ContentPageLayout, ContentSection, type Fact } from '@/components/content-page/ContentHeader';
import { MiniCard, RemovedItem } from '@/components/content-page/MiniCard';
import { AnnotationView } from '@/components/curation/AnnotationView';
import { ThumbnailImage } from '@/components/content/ThumbnailImage';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';
import type { Aggregates, Annotation, GuideResponse, PathResponse, PrerequisiteView, ResourceItem, SubjectResponse, UsedInItem } from '@/lib/api/generated';
import { isResourceType } from '@/lib/api/types';
import { formatAbsoluteDate } from '@/lib/format/date';
import { formatDuration } from '@/lib/format/duration';
import { formatFullNumber } from '@/lib/format/number';
import { hueStyle } from '@/lib/format/hue';
import { languageNamer } from '@/lib/format/language';

// A guide's page on the shared content layout: the main resource with what to use from it, the notes and
// exercises (Markdown, no raw HTML), the supplementary resources and the totals the server computes. No hooks: the
// server renders it for everyone, and PrivateContent in the browser for drafts and removed guides.

/** The facts a guide or path shows: totals computed by the server from its resources. */
export function curationFacts(
  content: GuideResponse | PathResponse,
  aggregates: Aggregates,
  itemCount: number,
  lang: Locale,
  dict: Messages,
): Fact[] {
  const p = dict.contentPage;
  const languageName = languageNamer(lang);
  const list = (values: string[]) => new Intl.ListFormat(lang, { type: 'unit' }).format(values);
  const facts: Fact[] = [];
  if (aggregates.durationMinutes != null) facts.push({ label: dict.resource.duration, value: formatDuration(aggregates.durationMinutes, dict.duration, lang) });
  facts.push({ label: p.items, value: formatFullNumber(itemCount, lang) });
  if (content.materialPurpose) facts.push({ label: dict.resource.purpose, value: dict.resource.purposeValues[content.materialPurpose] });
  if (aggregates.languages.length) facts.push({ label: p.languages, value: list(aggregates.languages.map(languageName)) });
  if (aggregates.resourceTypes.length) {
    facts.push({ label: p.resourceTypes, value: list(aggregates.resourceTypes.map((t) => (isResourceType(t) ? dict.resourceType[t] : t))) });
  }
  if (aggregates.hosts.length) facts.push({ label: p.websites, value: <bdi dir="ltr">{aggregates.hosts.join(', ')}</bdi> });
  if (aggregates.providers.length) facts.push({ label: p.publishers, value: <bdi>{list(aggregates.providers)}</bdi> });
  return facts;
}

export function UpdatedBetween({ aggregates, lang, dict }: { aggregates: Aggregates; lang: Locale; dict: Messages }) {
  if (!aggregates.oldestUpdateAt || !aggregates.newestUpdateAt) return null;
  return (
    <p className="text-sm text-muted-foreground">
      {interpolate(dict.contentPage.updatedBetween, {
        oldest: formatAbsoluteDate(aggregates.oldestUpdateAt, lang),
        newest: formatAbsoluteDate(aggregates.newestUpdateAt, lang),
      })}
    </p>
  );
}

/** A resource inside a guide or path: thumbnail, title, facts, what to use from it, and a link to open it. */
export function ResourceItemCard({
  resource,
  annotation,
  lang,
  dict,
  large,
}: {
  resource: ResourceItem;
  annotation?: Annotation;
  lang: Locale;
  dict: Messages;
  large?: boolean;
}) {
  if (resource.removed) return <RemovedItem label={dict.contentPage.removedItem} />;
  const type = isResourceType(resource.resourceType) ? dict.resourceType[resource.resourceType] : resource.resourceType;
  const duration = resource.durationMinutes != null ? formatDuration(resource.durationMinutes, dict.duration, lang) : null;
  return (
    <div className={`grid gap-3 rounded-2xl border p-3 ${large ? 'sm:grid-cols-[16rem_minmax(0,1fr)] sm:p-4' : 'sm:grid-cols-[9rem_minmax(0,1fr)]'}`}>
      <Link href={`/${lang}/resources/${resource.id}`} tabIndex={-1} aria-hidden className="tint-surface relative block aspect-video overflow-hidden rounded-xl" style={hueStyle(resource.id)}>
        {resource.thumbnailUrl && <ThumbnailImage src={resource.thumbnailUrl} />}
      </Link>
      <div className="grid min-w-0 content-start gap-2">
        <h3 dir="auto" lang={resource.languageCode} className={`${large ? 'text-lg' : 'text-base'} leading-snug font-semibold`}>
          <Link href={`/${lang}/resources/${resource.id}`} className="hover:underline">
            {resource.title}
          </Link>
        </h3>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {type && <span>{type}</span>}
          {duration && <span>{duration}</span>}
          {resource.provider && <bdi>{resource.provider}</bdi>}
        </p>
        <AnnotationView annotation={annotation} resourceType={resource.resourceType} messages={dict.annotation.view} locale={lang} />
        {resource.url && (
          <a
            href={resource.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-fit items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline"
          >
            {interpolate(dict.contentPage.openResource, { host: resource.host ?? '' })}
            <ArrowSquareOutIcon aria-hidden className="size-4 rtl:-scale-x-100" />
            <span className="sr-only">{dict.resource.opensNewTab}</span>
          </a>
        )}
      </div>
    </div>
  );
}

export function PrerequisiteList({ items, lang, dict }: { items: PrerequisiteView[]; lang: Locale; dict: Messages }) {
  if (items.length === 0) return <p className="text-muted-foreground">{dict.contentPage.noPrerequisites}</p>;
  return (
    <ul role="list" className="grid gap-2 sm:grid-cols-2">
      {items.map((p) => {
        const type = p.type.toLowerCase() as 'resource' | 'guide' | 'path';
        return (
          <li key={p.id}>
            {p.removed ? (
              <RemovedItem label={dict.contentPage.removedItem} />
            ) : (
              <MiniCard lang={lang} type={type} id={p.id} title={p.title ?? ''} typeLabel={dict.contentType[type]} />
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function GuideView({
  guide,
  subject,
  usedIn,
  lang,
  dict,
}: {
  guide: GuideResponse;
  subject: SubjectResponse | null;
  usedIn: UsedInItem[];
  lang: Locale;
  dict: Messages;
}) {
  const p = dict.contentPage;
  const ids = (name: string) => `${name}-${guide.id}`;
  const messages = { ...pickCommunityMessages(dict), contentPage: p };
  const author = guide.author ? { id: guide.author.id, username: guide.author.username, displayName: guide.author.displayName, avatarUrl: guide.author.avatarUrl } : null;
  const title = guide.title ?? dict.builder.untitled;
  const itemCount = (guide.mainResource ? 1 : 0) + guide.supplements.length;
  const banner =
    guide.status === 'REMOVED' ? (
      <RemovedBanner reason={guide.removedReason} messages={dict.moderation} />
    ) : guide.status === 'DRAFT' ? (
      <DraftBanner messages={p} />
    ) : undefined;

  return (
    <ContentPageLayout
      header={
        <ContentHeader
          type="guide"
          title={title}
          titleLang={guide.mainResource?.languageCode}
          subject={subject}
          author={author}
          createdAt={guide.publishedAt ?? guide.createdAt}
          updatedAt={guide.updatedAt}
          thumbnailUrl={guide.thumbnailUrl}
          thumbnailFallback={guide.aggregates.hosts[0]}
          entryLevel={guide.entryLevel}
          exitLevel={guide.exitLevel}
          facts={curationFacts(guide, guide.aggregates, itemCount, lang, dict)}
          banner={banner}
          lang={lang}
          dict={dict}
          actions={
            <ContentActions
              targetType="GUIDE"
              targetId={guide.id}
              title={title}
              author={author ?? undefined}
              editHref={`/${lang}/guides/${guide.id}/edit`}
              lang={lang}
              messages={messages}
            />
          }
        />
      }
    >
      {guide.description && (
        <p dir="auto" className="max-w-[70ch] text-lg leading-relaxed whitespace-pre-line text-foreground/90">
          {guide.description}
        </p>
      )}

      <ContentSection id={ids('main')} title={p.mainResource}>
        {guide.mainResource ? (
          <ResourceItemCard resource={guide.mainResource} annotation={guide.mainAnnotation} lang={lang} dict={dict} large />
        ) : (
          <RemovedItem label={p.removedItem} />
        )}
      </ContentSection>

      {guide.bodyMd && (
        <ContentSection id={ids('notes')} title={p.notes}>
          <Markdown>{guide.bodyMd}</Markdown>
        </ContentSection>
      )}

      {guide.supplements.length > 0 && (
        <ContentSection id={ids('supplements')} title={p.supplements}>
          <ol className="grid gap-3">
            {guide.supplements.map((s, index) => (
              <li key={`${s.resource.id}-${index}`}>
                <ResourceItemCard resource={s.resource} annotation={s.annotation} lang={lang} dict={dict} />
              </li>
            ))}
          </ol>
          <UpdatedBetween aggregates={guide.aggregates} lang={lang} dict={dict} />
        </ContentSection>
      )}

      <ContentSection id={ids('prerequisites')} title={dict.resource.prerequisites}>
        <PrerequisiteList items={guide.prerequisites} lang={lang} dict={dict} />
      </ContentSection>

      {usedIn.length > 0 && (
        <ContentSection id={ids('used-in')} title={p.usedIn}>
          <ul role="list" className="grid gap-2 sm:grid-cols-2">
            {usedIn.map((item) => (
              <li key={item.id}>
                <MiniCard lang={lang} type="path" id={item.id} title={item.title} thumbnailUrl={item.thumbnailUrl} typeLabel={dict.contentType.path} />
              </li>
            ))}
          </ul>
        </ContentSection>
      )}

      {guide.status !== 'DRAFT' && (
        <CommentThread targetType="GUIDE" targetId={guide.id} contentAuthorId={author?.id} lang={lang} messages={messages} />
      )}
    </ContentPageLayout>
  );
}
