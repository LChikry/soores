import { ChatCircleIcon } from '@phosphor-icons/react';
import Link from 'next/link';

import { RelativeTime } from '@/components/common/RelativeTime';
import type { Locale } from '@/i18n/config';
import { interpolate } from '@/i18n/interpolate';
import type { ContentCard as ContentCardData, ContentType } from '@/lib/api/types';
import { formatAbsoluteDate, toRelativeTimeStyle } from '@/lib/format/date';
import { formatCompactNumber, formatFullNumber } from '@/lib/format/number';

import { CardThumbnail } from './CardThumbnail';
import { ContributorAvatar } from './ContributorAvatar';
import type { CardMessages } from './messages';

// Rendered by ContentFeed, a Client Component (it virtualizes long lists), so
// this runs in the browser too. The server still renders the first page to HTML.

const detailSegment: Record<ContentType, string> = {
  resource: 'resources',
  guide: 'guides',
  path: 'paths',
};

export function ContentCard({
  item,
  lang,
  dict,
  rank,
  priority,
}: {
  item: ContentCardData;
  lang: Locale;
  dict: CardMessages;
  rank?: number; // on the ranking page
  priority?: boolean; // first row: load the thumbnail right away
}) {
  const href = `/${lang}/${detailSegment[item.type]}/${item.id}`;

  return (
    // The whole card is one link: the <a> sits on the title and its ::after
    // stretches over the card, so there is no interactive element inside another.
    <article className="relative flex flex-col gap-3 rounded-2xl p-2 transition-shadow hover:shadow-md hover:ring-1 hover:ring-border dark:hover:bg-card has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring motion-reduce:transition-none">
      <div className="relative">
        <CardThumbnail item={item} lang={lang} dict={dict} priority={priority} />
        {rank !== undefined && (
          <span className="absolute -end-1 -top-1 grid min-w-9 place-items-center rounded-full bg-foreground px-2 py-1 text-sm font-bold text-background tabular-nums shadow-md ring-2 ring-background">
            <span className="sr-only">{dict.card.rank}</span>
            {formatFullNumber(rank, lang)}
          </span>
        )}
      </div>

      <div className="flex gap-3">
        <ContributorAvatar contributor={item.contributor} locale={lang} />

        <div className="min-w-0 flex-1">
          {/* dir="auto" and lang: a French or Arabic title keeps its own
              direction and font whatever the interface language. */}
          <h2 dir="auto" lang={item.contentLanguage} className="line-clamp-2 text-[0.95rem] leading-snug font-semibold">
            <Link href={href} className="outline-none after:absolute after:inset-0 after:rounded-2xl">
              {item.title}
            </Link>
          </h2>

          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-muted-foreground">
            {item.contributor ? (
              // Above the card's stretched link (z-10), so it is a link of its own, not one inside another.
              <Link
                href={`/${lang}/u/${item.contributor.username}`}
                dir="auto"
                className="relative z-10 truncate rounded hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {item.contributor.displayName}
              </Link>
            ) : (
              <span className="truncate">{dict.card.deletedAccount}</span>
            )}
            <span className="inline-flex items-center gap-1">
              <ChatCircleIcon aria-hidden className="size-4" />
              <span aria-hidden>{formatCompactNumber(item.commentCount, lang)}</span>
              <span className="sr-only">
                {interpolate(dict.card.commentsLabel, { count: formatFullNumber(item.commentCount, lang) })}
              </span>
            </span>
            <RelativeTime
              dateTime={item.createdAt}
              locale={lang}
              absolute={formatAbsoluteDate(item.createdAt, lang)}
              relativeStyle={toRelativeTimeStyle(dict.time.relativeStyle)}
            />
          </p>
        </div>
      </div>
    </article>
  );
}
