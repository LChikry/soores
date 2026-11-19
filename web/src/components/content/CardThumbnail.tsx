import { ArrowFatDownIcon, ArrowFatUpIcon, ArrowRightIcon, BookOpenTextIcon, LinkSimpleIcon, PathIcon } from '@phosphor-icons/react';
import type { ReactNode } from 'react';

import type { Locale } from '@/i18n/config';
import { interpolate } from '@/i18n/interpolate';
import { isResourceType, type ContentCard } from '@/lib/api/types';
import { formatDuration } from '@/lib/format/duration';
import { hueStyle } from '@/lib/format/hue';
import { levelLabel } from '@/lib/format/level';
import { formatCompactNumber, formatFullNumber } from '@/lib/format/number';

import type { CardMessages } from './messages';
import { ThumbnailImage } from './ThumbnailImage';

const typeIcons = {
  resource: LinkSimpleIcon,
  guide: BookOpenTextIcon,
  path: PathIcon,
};

/**
 * Small label on the thumbnail: white on dark translucent, readable on any image.
 * No backdrop-blur: with four badges per card, a feed has about a hundred of
 * them, and the browser can't redraw that many blurs while scrolling, so new
 * rows showed up as empty dark boxes for a moment.
 */
function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-badge px-1.5 py-0.5 text-xs font-medium text-badge-foreground">
      {children}
    </span>
  );
}

export function CardThumbnail({
  item,
  lang,
  dict,
  priority,
}: {
  item: ContentCard;
  lang: Locale;
  dict: CardMessages;
  priority?: boolean;
}) {
  const entry = levelLabel(item.entryLevel, dict.level);
  const exit = levelLabel(item.exitLevel, dict.level);
  const votes = formatCompactNumber(item.netVotes, lang);
  const duration =
    item.estimatedDurationMinutes == null ? null : formatDuration(item.estimatedDurationMinutes, dict.duration, lang);
  const TypeIcon = typeIcons[item.type];

  // Placeholder art: shown when there is no thumbnail, and under one that fails to load.
  const fallbackTitle =
    item.type === 'resource'
      ? item.hosts[0]
      : interpolate(dict.card.itemCount, { count: formatFullNumber(item.itemCount ?? 0, lang) });
  const fallbackSubtitle =
    item.type === 'resource'
      ? isResourceType(item.resourceType)
        ? dict.resourceType[item.resourceType]
        : null
      : item.hosts.slice(0, 3).join(' · ');

  return (
    <div
      className="tint-surface @container relative aspect-video overflow-hidden rounded-xl ring-1 ring-foreground/5"
      style={hueStyle(item.subject.id)}
    >
      <div
        aria-hidden
        className="tint-ink absolute inset-0 flex flex-col items-center justify-center gap-1 px-6 pt-12 pb-7 text-center"
      >
        {/* Only on wider thumbnails: on narrow ones it would slide under the badges. */}
        <TypeIcon className="mb-1 hidden size-7 opacity-70 @2xs:block" />
        <span className="line-clamp-1 text-base font-semibold">{fallbackTitle}</span>
        {fallbackSubtitle && <span className="text-xs">{fallbackSubtitle}</span>}
      </div>
      {item.thumbnailUrl && <ThumbnailImage src={item.thumbnailUrl} priority={priority} />}

      <div className="absolute start-2 top-2 flex flex-col items-start gap-1">
        <Badge>{dict.contentType[item.type]}</Badge>
        <Badge>
          {/* Seen: "Newcomer → Competent". Heard: "From Newcomer to Competent". */}
          <span aria-hidden className="inline-flex items-center gap-1">
            {entry}
            <ArrowRightIcon weight="bold" className="size-3 rtl:-scale-x-100" />
            {exit}
          </span>
          <span className="sr-only">{interpolate(dict.card.levelRange, { entry, exit })}</span>
        </Badge>
      </div>

      <div className="absolute inset-x-2 bottom-2 flex items-end justify-between gap-2">
        <Badge>
          <span aria-hidden className="inline-flex items-center gap-1">
            {item.netVotes < 0 ? (
              <ArrowFatDownIcon weight="fill" className="size-3" />
            ) : (
              <ArrowFatUpIcon weight="fill" className="size-3" />
            )}
            {votes}
          </span>
          <span className="sr-only">
            {interpolate(dict.card.netVotesLabel, { count: formatFullNumber(item.netVotes, lang) })}
          </span>
        </Badge>
        {duration && (
          <Badge>
            <span aria-hidden>{duration}</span>
            <span className="sr-only">{interpolate(dict.card.durationLabel, { duration })}</span>
          </Badge>
        )}
      </div>
    </div>
  );
}
