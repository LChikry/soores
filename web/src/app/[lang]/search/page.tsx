import type { Metadata } from 'next';
import { Suspense } from 'react';

import { ContentGrid } from '@/components/content/ContentGrid';
import { ContentGridSkeleton } from '@/components/content/ContentGridSkeleton';
import { Skeleton } from '@/components/ui/skeleton';
import type { Locale } from '@/i18n/config';
import { getDictionary, type Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';
import { getLocale } from '@/i18n/params';
import { searchContents } from '@/lib/api/contents';

// Search: the page shell (top bar, rail, skeleton) is prerendered; the results
// depend on ?q=, which only exists per request, so they stream in afterwards.

export async function generateMetadata({ params }: PageProps<'/[lang]/search'>): Promise<Metadata> {
  const dict = await getDictionary(await getLocale(params));
  // Doesn't read searchParams, so the metadata stays part of the static shell.
  return { title: dict.search.label, robots: { index: false } };
}

export default async function SearchPage({ params, searchParams }: PageProps<'/[lang]/search'>) {
  const lang = await getLocale(params);
  const dict = await getDictionary(lang);

  return (
    <div className="mx-auto max-w-[2000px]">
      {/* searchParams is read only inside <Suspense>: everything outside it
          stays in the prerendered shell, and the fallback shows meanwhile. */}
      <Suspense fallback={<ResultsSkeleton />}>
        <SearchResults lang={lang} dict={dict} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function SearchResults({
  lang,
  dict,
  searchParams,
}: {
  lang: Locale;
  dict: Messages;
  searchParams: PageProps<'/[lang]/search'>['searchParams'];
}) {
  const { q } = await searchParams;
  const query = (Array.isArray(q) ? q[0] : q)?.trim() ?? '';

  if (!query) {
    return (
      <>
        <h1 className="sr-only">{dict.search.label}</h1>
        <p className="py-16 text-center text-muted-foreground">{dict.search.emptyQuery}</p>
      </>
    );
  }

  const items = await searchContents(query);

  return (
    <>
      <h1 dir="auto" className="mb-4 px-2 text-lg font-semibold">
        {interpolate(dict.search.resultsFor, { query })}
      </h1>
      {items.length > 0 ? (
        <ContentGrid items={items} lang={lang} dict={dict} />
      ) : (
        <p className="px-2 py-12 text-muted-foreground">
          {interpolate(dict.search.noResults, { query })}
        </p>
      )}
    </>
  );
}

function ResultsSkeleton() {
  return (
    <>
      <Skeleton className="mx-2 mb-4 h-7 w-64" />
      <ContentGridSkeleton />
    </>
  );
}
