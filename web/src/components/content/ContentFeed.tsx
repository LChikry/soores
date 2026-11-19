'use client';

// Client Component: an endless list of cards. Pages after the first load in the
// browser (useInfiniteQuery, cursor pagination), and only the rows near the
// viewport exist in the DOM (TanStack Virtual), so scrolling through thousands
// of cards stays as light as the first screen.
//
// The server renders the first page as plain HTML (ContentGrid): it is what
// search engines and the first paint see. Virtualizing needs the window's size,
// and loading more needs the browser, so both start right after hydration.

import { useInfiniteQuery } from '@tanstack/react-query';
import { useWindowVirtualizer } from '@tanstack/react-virtual';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';

import { Button } from '@/components/ui/button';
import type { Locale } from '@/i18n/config';
import { listContentsInfiniteOptions } from '@/lib/api/generated/@tanstack/react-query.gen';
import type { ListContentsData } from '@/lib/api/generated';
import { PAGE_SIZE, type ContentPage } from '@/lib/api/types';
import { chunk } from '@/lib/chunk';

import { ContentCard } from './ContentCard';
import { ContentGrid } from './ContentGrid';
import type { CardMessages } from './messages';

const GAP = 16; // gap-4, as in gridClassName (./grid)

// The breakpoints of gridClassName, widest first.
const COLUMN_QUERIES: [query: string, columns: number][] = [
  ['(min-width: 100rem)', 4],
  ['(min-width: 64rem)', 3],
  ['(min-width: 48rem)', 2],
];

function subscribeToColumns(onChange: () => void) {
  const lists = COLUMN_QUERIES.map(([query]) => window.matchMedia(query));
  lists.forEach((list) => list.addEventListener('change', onChange));
  return () => lists.forEach((list) => list.removeEventListener('change', onChange));
}

const getColumns = () => COLUMN_QUERIES.find(([query]) => window.matchMedia(query).matches)?.[1] ?? 1;

/** Cards per row in this window, or null while server rendering and hydrating. */
function useColumns(): number | null {
  return useSyncExternalStore(subscribeToColumns, getColumns, () => null);
}

type FeedProps = {
  initialPage: ContentPage;
  query?: NonNullable<ListContentsData['query']>; // GET /contents' filters and sort; none on Explore (newest)
  numbered?: boolean; // the ranking page shows each card's rank
  emptyMessage?: string; // instead of dict.feed.empty
  lang: Locale;
  dict: CardMessages;
};

export function ContentFeed(props: FeedProps) {
  const columns = useColumns();
  const { initialPage, lang, dict } = props;

  if (initialPage.items.length === 0) {
    return <p className="py-16 text-center text-muted-foreground">{props.emptyMessage ?? dict.feed.empty}</p>;
  }
  // Prerendering and hydration: the first page as plain HTML. TanStack Query
  // reads the clock when it creates a query, which a prerendered page must not
  // do, so the live feed only starts once the page runs in the browser.
  if (columns === null) {
    const setSize = initialPage.nextCursor ? -1 : initialPage.items.length;
    return <ContentGrid items={initialPage.items} lang={lang} dict={dict} setSize={setSize} numbered={props.numbered} />;
  }
  return <LiveFeed {...props} columns={columns} />;
}

function LiveFeed({ initialPage, query, lang, dict, columns, numbered }: FeedProps & { columns: number }) {
  const feed = useInfiniteQuery({
    ...listContentsInfiniteOptions({ query: { ...query, limit: PAGE_SIZE } }),
    initialPageParam: '', // a blank cursor = the first page
    getNextPageParam: (last) => last.nextCursor, // undefined on the last page: no more to load
    initialData: { pages: [initialPage], pageParams: [''] },
    staleTime: 60_000, // the server's copy is at most about a minute old too ('minutes' cache life)
  });

  const items = feed.data.pages.flatMap((page) => page.items);
  // aria-setsize -1 = "unknown": more pages may follow.
  const setSize = feed.hasNextPage ? -1 : items.length;

  return (
    <>
      <VirtualRows
        rows={chunk(items, columns)}
        columns={columns}
        setSize={setSize}
        lang={lang}
        dict={dict}
        numbered={numbered}
        onNearEnd={() => {
          if (feed.hasNextPage && !feed.isFetchingNextPage && !feed.isFetchNextPageError) {
            void feed.fetchNextPage();
          }
        }}
      />

      {/* Scrolling loads more by itself; the button is there for keyboards and for retrying. */}
      <div className="flex justify-center py-8" aria-live="polite">
        {feed.isFetchingNextPage ? (
          <p className="text-sm text-muted-foreground">{dict.feed.loading}</p>
        ) : feed.isFetchNextPageError ? (
          <div className="flex items-center gap-3 text-sm">
            <span className="text-destructive">{dict.feed.error}</span>
            <Button variant="outline" size="sm" className="rounded-full" onClick={() => void feed.fetchNextPage()}>
              {dict.feed.retry}
            </Button>
          </div>
        ) : feed.hasNextPage ? (
          <Button variant="outline" className="rounded-full" onClick={() => void feed.fetchNextPage()}>
            {dict.feed.loadMore}
          </Button>
        ) : (
          feed.data.pages.length > 1 && <p className="text-sm text-muted-foreground">{dict.feed.end}</p>
        )}
      </div>
    </>
  );
}

function VirtualRows({
  rows,
  columns,
  setSize,
  lang,
  dict,
  numbered,
  onNearEnd,
}: {
  rows: ContentPage['items'][];
  columns: number;
  setSize: number;
  lang: Locale;
  dict: CardMessages;
  numbered?: boolean;
  onNearEnd: () => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  // Where the list starts on the page: the virtualizer counts rows from the top of the window.
  const [scrollMargin, setScrollMargin] = useState(0);
  useLayoutEffect(() => {
    const list = listRef.current;
    if (list) setScrollMargin(list.getBoundingClientRect().top + window.scrollY);
  }, []);

  const virtualizer = useWindowVirtualizer({
    count: rows.length,
    estimateSize: () => 340, // a 16:9 thumbnail plus two lines of text at 3 columns; measured right after
    overscan: 2,
    gap: GAP,
    scrollMargin,
  });
  const virtualRows = virtualizer.getVirtualItems();

  // Two rows before the end, fetch the next page.
  const lastIndex = virtualRows.at(-1)?.index ?? 0;
  useEffect(() => {
    if (lastIndex >= rows.length - 2) onNearEnd();
  }, [lastIndex, rows.length, onNearEnd]);

  return (
    // ARIA roles instead of <ul>/<li>: each row needs a wrapper to position it,
    // and a <div> isn't allowed between them. role="none" leaves the wrapper out
    // of the accessibility tree, so the cards are still one list.
    <div ref={listRef} role="list" className="relative" style={{ height: virtualizer.getTotalSize() }}>
      {virtualRows.map((row) => (
        <div
          key={row.key}
          role="none"
          data-index={row.index}
          ref={virtualizer.measureElement}
          className="absolute inset-x-0 top-0 grid gap-4"
          style={{
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            transform: `translateY(${row.start - virtualizer.options.scrollMargin}px)`,
          }}
        >
          {rows[row.index]!.map((item, column) => (
            <div
              key={item.id}
              role="listitem"
              aria-posinset={row.index * columns + column + 1}
              aria-setsize={setSize}
            >
              <ContentCard item={item} lang={lang} dict={dict} rank={numbered ? row.index * columns + column + 1 : undefined} priority={row.index === 0} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
