import { ArrowSquareOutIcon, WarningIcon } from '@phosphor-icons/react/ssr';
import type { ReactNode } from 'react';

import { CommentThread } from '@/components/community/CommentThread';
import { pickCommunityMessages } from '@/components/community/messages';
import { RemovedBanner } from '@/components/content-page/Banners';
import { ContentActions } from '@/components/content-page/ContentActions';
import { ContentHeader, ContentPageLayout, ContentSection, type Fact } from '@/components/content-page/ContentHeader';
import { MiniCard } from '@/components/content-page/MiniCard';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';
import type { ContentCard, ResourceResponse, SubjectResponse, UsedInItem, UserSummary } from '@/lib/api/generated';
import { isResourceType } from '@/lib/api/types';
import { formatAbsoluteDate } from '@/lib/format/date';
import { formatDuration } from '@/lib/format/duration';
import { languageNamer } from '@/lib/format/language';

// A resource's page (FR-CNT-01) on the shared content layout. No hooks and no server-only imports: the server
// renders it for everyone, and PrivateContent renders it in the browser for a removed resource's contributor and
// moderators.

export type ResourceViewProps = {
  resource: ResourceResponse;
  subject: SubjectResponse | null;
  contributor: UserSummary | null;
  usedIn: UsedInItem[];
  related: ContentCard[];
  lang: Locale;
  dict: Messages;
};

export function resourceFacts(resource: ResourceResponse, lang: Locale, dict: Messages): Fact[] {
  const m = dict.resource;
  const languageName = languageNamer(lang);
  const facts: Fact[] = [];
  if (resource.estimatedDurationMinutes != null) {
    facts.push({ label: m.duration, value: formatDuration(resource.estimatedDurationMinutes, dict.duration, lang) });
  }
  facts.push({ label: m.type, value: isResourceType(resource.resourceType) ? dict.resourceType[resource.resourceType] : resource.resourceType });
  facts.push({ label: m.purpose, value: m.purposeValues[resource.materialPurpose] });
  if (resource.language) facts.push({ label: m.language, value: languageName(resource.language) });
  if (resource.subtitles.length > 0) {
    facts.push({ label: m.subtitles, value: new Intl.ListFormat(lang).format(resource.subtitles.map(languageName)) });
  }
  if (resource.provider) facts.push({ label: m.provider, value: <bdi>{resource.provider}</bdi> });
  if (resource.instructors) facts.push({ label: m.instructors, value: <bdi>{resource.instructors}</bdi> });
  return facts;
}

export function ResourceView({ resource, subject, contributor, usedIn, related, lang, dict }: ResourceViewProps) {
  const m = dict.resource;
  const p = dict.contentPage;
  const ids = (name: string) => `${name}-${resource.id}`; // unique: Next.js keeps the previous page in the DOM for Back
  const messages = { ...pickCommunityMessages(dict), contentPage: p };
  const metadataMessages = {
    level: dict.level,
    resourceType: dict.resourceType,
    newResource: dict.newResource,
    purposeValues: m.purposeValues,
  };
  const author = contributor ? { id: contributor.id, username: contributor.username, displayName: contributor.displayName, avatarUrl: contributor.avatarUrl } : null;
  const relatedOthers = related.filter((item) => item.id !== resource.id).slice(0, 6);

  const openOn: ReactNode = (
    <Button asChild className="h-10 w-full gap-2 rounded-full px-5 sm:w-auto">
      {/* noopener: the opened site can't script this tab; noreferrer: it isn't told where the visitor came from. */}
      <a href={resource.url} target="_blank" rel="noopener noreferrer">
        {interpolate(m.openOn, { host: resource.host })}
        <ArrowSquareOutIcon aria-hidden className="rtl:-scale-x-100" />
        <span className="sr-only">{m.opensNewTab}</span>
      </a>
    </Button>
  );

  return (
    <ContentPageLayout
      header={
        <ContentHeader
          type="resource"
          title={resource.title}
          titleLang={resource.language}
          subject={subject}
          author={author}
          createdAt={resource.createdAt}
          thumbnailUrl={resource.thumbnailUrl}
          thumbnailFallback={resource.host}
          entryLevel={resource.entryLevel}
          exitLevel={resource.exitLevel}
          facts={resourceFacts(resource, lang, dict)}
          banner={resource.status === 'REMOVED' ? <RemovedBanner reason={resource.removedReason} messages={dict.moderation} /> : undefined}
          lang={lang}
          dict={dict}
          actions={
            <ContentActions
              targetType="RESOURCE"
              targetId={resource.id}
              title={resource.title}
              author={author ?? undefined}
              primary={openOn}
              metadataMessages={metadataMessages}
              lang={lang}
              messages={messages}
            />
          }
        />
      }
    >
      <ContentSection id={ids('about')} title={p.about}>
        {!resource.urlValid && (
          <p className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm">
            <WarningIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
            {m.unreachable}
          </p>
        )}
        {resource.description && (
          <p dir="auto" lang={resource.language} className="max-w-[70ch] leading-relaxed whitespace-pre-line text-foreground/90">
            {resource.description}
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          {resource.lastUpdateAt
            ? interpolate(p.hostUpdated, { host: resource.host, date: formatAbsoluteDate(resource.lastUpdateAt, lang) })
            : null}
        </p>
      </ContentSection>

      <ContentSection id={ids('prerequisites')} title={m.prerequisites}>
        {resource.prerequisites.length === 0 ? (
          <p className="text-muted-foreground">{m.noPrerequisites}</p>
        ) : (
          <ul role="list" className="grid gap-2 sm:grid-cols-2">
            {resource.prerequisites.map((prerequisite) => (
              <li key={prerequisite.id}>
                <MiniCard
                  lang={lang}
                  type="resource"
                  id={prerequisite.id}
                  title={prerequisite.title}
                  thumbnailUrl={prerequisite.thumbnailUrl}
                  typeLabel={dict.contentType.resource}
                />
              </li>
            ))}
          </ul>
        )}
      </ContentSection>

      {usedIn.length > 0 && (
        <ContentSection id={ids('used-in')} title={p.usedIn}>
          <ul role="list" className="grid gap-2 sm:grid-cols-2">
            {usedIn.map((item) => {
              const type = item.type === 'GUIDE' ? 'guide' : 'path';
              return (
                <li key={item.id}>
                  <MiniCard lang={lang} type={type} id={item.id} title={item.title} thumbnailUrl={item.thumbnailUrl} typeLabel={dict.contentType[type]} />
                </li>
              );
            })}
          </ul>
        </ContentSection>
      )}

      {relatedOthers.length > 0 && (
        <ContentSection id={ids('related')} title={p.related}>
          <ul role="list" className="grid gap-2 sm:grid-cols-2">
            {relatedOthers.map((item) => (
              <li key={item.id}>
                <MiniCard
                  lang={lang}
                  type="resource"
                  id={item.id}
                  title={item.title}
                  thumbnailUrl={item.thumbnailUrl}
                  typeLabel={isResourceType(item.resourceType) ? dict.resourceType[item.resourceType] : dict.contentType.resource}
                  meta={item.hosts[0] ? <span dir="ltr" className="ms-1">{item.hosts[0]}</span> : undefined}
                />
              </li>
            ))}
          </ul>
        </ContentSection>
      )}

      <CommentThread targetType="RESOURCE" targetId={resource.id} contentAuthorId={author?.id} lang={lang} messages={messages} />
    </ContentPageLayout>
  );
}
