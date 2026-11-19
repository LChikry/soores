import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { ContentFeed } from '@/components/content/ContentFeed';
import { ContentGridSkeleton } from '@/components/content/ContentGridSkeleton';
import { pickCardMessages } from '@/components/content/messages';
import { SortSelect } from '@/components/search/SortSelect';
import type { Locale } from '@/i18n/config';
import { getDictionary, type Messages } from '@/i18n/dictionaries';
import { getLocale } from '@/i18n/params';
import { getContents } from '@/lib/api/contents';
import { getSubjects } from '@/lib/api/resources';
import { PAGE_SIZE } from '@/lib/api/types';
import { contentTypes, parseRanking, periods, rankingHref, rankingToApiQuery, type RankingState } from '@/lib/search/filters';

// The ranking (release_2.md "Search, filters, ranking"): GET /contents?sort=score&period=…, best first, numbered.
// The heading is prerendered; the tabs and the list depend on the URL, so they stream in.

export async function generateMetadata({ params }: PageProps<'/[lang]/ranking'>): Promise<Metadata> {
  const dict = await getDictionary(await getLocale(params));
  return { title: dict.ranking.title, description: dict.ranking.intro };
}

export default async function RankingPage({ params, searchParams }: PageProps<'/[lang]/ranking'>) {
  const lang = await getLocale(params);
  const dict = await getDictionary(lang);
  return (
    <div className="mx-auto max-w-[2000px]">
      <div className="mb-6 grid gap-1 px-2">
        <h1 className="text-2xl font-semibold tracking-tight">{dict.ranking.title}</h1>
        <p className="text-muted-foreground">{dict.ranking.intro}</p>
      </div>
      <Suspense fallback={<ContentGridSkeleton />}>
        <Ranking lang={lang} dict={dict} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Ranking({ lang, dict, searchParams }: { lang: Locale; dict: Messages; searchParams: PageProps<'/[lang]/ranking'>['searchParams'] }) {
  const m = dict.ranking;
  const state = parseRanking(await searchParams);
  const [firstPage, subjects] = await Promise.all([getContents(rankingToApiQuery(state, PAGE_SIZE)), getSubjects()]);
  const tabs: [RankingState['type'], string][] = [[undefined, m.all], ...contentTypes.map((type): [RankingState['type'], string] => [type, m[`${type}s`]])];
  const feedQuery = { ...rankingToApiQuery(state, PAGE_SIZE), limit: undefined }; // the feed sets its own page size

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-3 px-2">
        <nav aria-label={m.types} className="me-auto">
          <ul role="list" className="flex flex-wrap gap-1 rounded-full bg-muted p-1">
            {tabs.map(([type, label]) => {
              const current = state.type === type;
              return (
                <li key={label}>
                  <Link
                    href={rankingHref(lang, { ...state, type })}
                    scroll={false}
                    aria-current={current ? 'page' : undefined}
                    className={`block rounded-full px-4 py-1.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      current ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <SortSelect
          label={m.subject}
          value={state.subjectId ?? ''}
          options={[
            { value: '', label: m.anySubject, href: rankingHref(lang, { ...state, subjectId: undefined }) },
            ...subjects.map((subject) => ({ value: subject.id, label: subject.name, href: rankingHref(lang, { ...state, subjectId: subject.id }) })),
          ]}
        />
        <SortSelect
          label={m.period}
          value={state.period}
          options={periods.map((period) => ({ value: period, label: m.periods[period], href: rankingHref(lang, { ...state, period }) }))}
        />
      </div>
      {firstPage.items.length > 0 ? (
        <ContentFeed key={rankingHref(lang, state)} initialPage={firstPage} query={feedQuery} numbered lang={lang} dict={pickCardMessages(dict)} />
      ) : (
        <div className="grid justify-items-center gap-2 py-16 text-center">
          <p className="font-medium">{m.empty[state.period]}</p>
          <p className="text-sm text-muted-foreground">{m.emptyHint}</p>
        </div>
      )}
    </>
  );
}
