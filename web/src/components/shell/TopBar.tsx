import Link from 'next/link';
import { Suspense } from 'react';

import { pickFilterMessages } from '@/components/search/messages';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';

import { CreateButton } from './CreateButton';
import { OfflineNotice } from './OfflineNotice';
import { SearchBox, SearchForm } from './SearchBox';

// Server Component. Only the pieces that need the browser (search box, Create
// dialog) are Client Components, and they get just the strings they display.

export function TopBar({ lang, dict }: { lang: Locale; dict: Messages }) {
  const searchLabels = {
    label: dict.search.label,
    placeholder: dict.search.placeholder,
    clear: dict.search.clear,
    filters: dict.search.filters,
  };
  const filterMessages = pickFilterMessages(dict);

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/80">
      {/* Phones: wordmark and Create on row 1, search on row 2.
          From 768 px: one row, search centered. */}
      <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-4 py-2 md:h-16 md:grid-cols-[1fr_minmax(0,40rem)_1fr] md:py-0 md:ps-6">
        <Link
          href={`/${lang}`}
          lang="en"
          className="justify-self-start rounded-md font-serif text-[1.75rem] leading-none font-semibold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {dict.app.name}
        </Link>

        <div className="col-span-2 row-start-2 md:col-span-1 md:col-start-2 md:row-start-1">
          {/* The prerendered HTML holds the fallback (an empty search form);
              the browser then renders SearchBox, which reads ?q= from the URL. */}
          <Suspense fallback={<SearchForm lang={lang} labels={searchLabels} filterMessages={filterMessages} />}>
            <SearchBox lang={lang} labels={searchLabels} filterMessages={filterMessages} />
          </Suspense>
        </div>

        <div className="col-start-2 row-start-1 justify-self-end md:col-start-3">
          <CreateButton lang={lang} labels={dict.create} />
        </div>
      </div>
      <OfflineNotice label={dict.offline.notice} />
    </header>
  );
}
