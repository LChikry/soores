import type { Metadata } from 'next';
import { Suspense } from 'react';

import { ContentFeed } from '@/components/content/ContentFeed';
import { ContentGridSkeleton } from '@/components/content/ContentGridSkeleton';
import { pickCardMessages } from '@/components/content/messages';
import { SubscribeButton } from '@/components/notifications/SubscribeButton';
import { ActiveFilters, type FilterChip } from '@/components/search/ActiveFilters';
import { SortSelect } from '@/components/search/SortSelect';
import { Skeleton } from '@/components/ui/skeleton';
import type { Locale } from '@/i18n/config';
import { getDictionary, type Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';
import { getLocale } from '@/i18n/params';
import { getContentsPage } from '@/lib/api/contents';
import { getSubjectById } from '@/lib/api/resources';
import { PAGE_SIZE, isResourceType } from '@/lib/api/types';
import { languageNamer } from '@/lib/format/language';
import { levelLabel } from '@/lib/format/level';
import {
  effectiveSort,
  emptyFilters,
  filtersToApiQuery,
  filtersToSearchParams,
  hasCriteria,
  parseFilters,
  sorts,
  type SearchFilters,
} from '@/lib/search/filters';

// Search: the page shell (top bar, rail, skeleton) is prerendered; the results depend on the URL (?q=, filters,
// sort), which only exists per request, so they stream in afterwards.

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
  const filters = parseFilters(await searchParams);
  const query = filters.q.trim();

  if (!hasCriteria(filters)) {
    return (
      <>
        <h1 className="sr-only">{dict.search.label}</h1>
        <p className="py-16 text-center text-muted-foreground">{dict.search.emptyQuery}</p>
      </>
    );
  }

  const [firstPage, chips, subject] = await Promise.all([
    getContentsPage(filters),
    filterChips(filters, lang, dict),
    filters.subjectId ? getSubjectById(filters.subjectId) : null,
  ]);
  const sortHref = (sort: string) => searchHref(lang, { ...filters, sort: sort as SearchFilters['sort'] });
  const clearHref = searchHref(lang, { ...emptyFilters, q: filters.q, sort: filters.sort });

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3 px-2">
        <h1 dir="auto" className="me-auto text-lg font-semibold">
          {query ? interpolate(dict.search.resultsFor, { query }) : dict.search.filteredResults}
        </h1>
        {subject && <SubscribeButton subjectId={subject.id} subjectName={subject.name} lang={lang} messages={dict.notifications} />}
        <SortSelect
          label={dict.filters.sort}
          value={effectiveSort(filters)}
          options={sorts.filter((sort) => sort !== 'relevance' || query).map((sort) => ({ value: sort, label: dict.filters.sorts[sort], href: sortHref(sort) }))}
        />
      </div>
      {chips.length > 0 && (
        <ActiveFilters chips={chips} clearHref={clearHref} labels={{ active: dict.filters.active, clearAll: dict.filters.clearAll, remove: dict.filters.remove }} />
      )}
      {firstPage.items.length > 0 ? (
        // key: new filters are a new list, not more pages of the old one.
        <ContentFeed
          key={filtersToSearchParams(filters).toString()}
          initialPage={firstPage}
          query={withoutLimit(filtersToApiQuery(filters, PAGE_SIZE))}
          lang={lang}
          dict={pickCardMessages(dict)}
        />
      ) : (
        <p className="px-2 py-12 text-muted-foreground">
          {chips.length === 0 ? interpolate(dict.search.noResults, { query }) : dict.search.noFilteredResults}
        </p>
      )}
    </>
  );
}

/** The feed adds its own page size. */
function withoutLimit<T extends { limit?: number }>(query: T): Omit<T, 'limit'> {
  return { ...query, limit: undefined };
}

function searchHref(lang: Locale, filters: SearchFilters): string {
  const query = filtersToSearchParams(filters).toString();
  return `/${lang}/search${query ? `?${query}` : ''}`;
}

/** One removable chip per active filter value; each links to the same search without it. */
async function filterChips(filters: SearchFilters, lang: Locale, dict: Messages): Promise<FilterChip[]> {
  const m = dict.filters;
  const chips: FilterChip[] = [];
  const add = (label: string, without: Partial<SearchFilters>) =>
    chips.push({ label, href: searchHref(lang, { ...filters, ...without }) });
  const languageName = languageNamer(lang);

  filters.types.forEach((type) => add(dict.contentType[type], { types: filters.types.filter((t) => t !== type) }));
  if (filters.subjectId) {
    const subject = await getSubjectById(filters.subjectId);
    add(subject?.name ?? m.subject, { subjectId: undefined });
  }
  if (filters.entryLevel) add(`${m.entry}: ${levelLabel(filters.entryLevel, dict.level)}`, { entryLevel: undefined });
  if (filters.exitLevel) add(`${m.exit}: ${levelLabel(filters.exitLevel, dict.level)}`, { exitLevel: undefined });
  if (filters.duration) add(m.durations[filters.duration], { duration: undefined });
  if (filters.purpose) add(dict.resource.purposeValues[filters.purpose], { purpose: undefined });
  filters.languages.forEach((code) => add(languageName(code), { languages: filters.languages.filter((l) => l !== code) }));
  filters.resourceTypes.forEach((type) =>
    add(isResourceType(type) ? dict.resourceType[type] : type, { resourceTypes: filters.resourceTypes.filter((t) => t !== type) }),
  );
  filters.hosts.forEach((host) => add(host, { hosts: filters.hosts.filter((h) => h !== host) }));
  filters.providers.forEach((provider) => add(provider, { providers: filters.providers.filter((p) => p !== provider) }));
  return chips;
}

function ResultsSkeleton() {
  return (
    <>
      <Skeleton className="mx-2 mb-4 h-7 w-64" />
      <ContentGridSkeleton />
    </>
  );
}
