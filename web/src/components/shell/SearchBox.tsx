'use client';

// Client Component: the clear (×) button must appear and disappear as the
// visitor types, which needs browser state.
//
// The form itself is a plain GET form (action=/{lang}/search, name=q), so
// searching works before JavaScript loads, or without it.

import { MagnifyingGlassIcon, SlidersHorizontalIcon, XIcon } from '@phosphor-icons/react';
import dynamic from 'next/dynamic';
import { usePathname, useSearchParams } from 'next/navigation';
import { useId, useRef, useState } from 'react';

import type { FilterMessages } from '@/components/search/messages';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';
import { countFilters, emptyFilters, filtersToSearchParams, parseFilters, type SearchFilters } from '@/lib/search/filters';

// The panel's code loads the first time Filters is pressed, not with every page.
const FilterPanel = dynamic(() => import('@/components/search/FilterPanel'), { ssr: false });

export type SearchLabels = Pick<Messages['search'], 'label' | 'placeholder' | 'clear' | 'filters'>;

type SearchFormProps = {
  lang: Locale;
  labels: SearchLabels;
  filterMessages: FilterMessages;
  filters?: SearchFilters; // the ones in the URL, on the search page
};

/**
 * Fills the field with the current ?q= and keeps the page's filters. useSearchParams() can't be known when the
 * page is prerendered, so TopBar wraps this in <Suspense> and the prerendered HTML shows <SearchForm> with an
 * empty field instead.
 */
export function SearchBox(props: Omit<SearchFormProps, 'filters'>) {
  const params = useSearchParams();
  const onSearchPage = usePathname() === `/${props.lang}/search`;
  const filters = onSearchPage ? parseFilters(params) : undefined;
  // `key` re-creates the form when the URL changes.
  return <SearchForm key={params.toString()} {...props} filters={filters} />;
}

export function SearchForm({ lang, labels, filterMessages, filters }: SearchFormProps) {
  const [value, setValue] = useState(filters?.q ?? '');
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelLoaded, setPanelLoaded] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const active = filters ? countFilters(filters) : 0;
  // Searching new words on the search page keeps its filters and sort (sent as hidden fields).
  const kept = filters ? [...filtersToSearchParams({ ...filters, q: '' }).entries()] : [];

  return (
    <form role="search" aria-label={labels.label} method="get" action={`/${lang}/search`} className="flex h-10 w-full">
      <div className="relative flex min-w-0 flex-1 items-center rounded-s-full border border-input bg-background focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
        <MagnifyingGlassIcon
          aria-hidden
          className="pointer-events-none absolute start-3.5 size-5 text-muted-foreground"
        />
        <label htmlFor={inputId} className="sr-only">
          {labels.label}
        </label>
        <input
          ref={inputRef}
          id={inputId}
          type="search"
          name="q"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={labels.placeholder}
          enterKeyHint="search"
          autoComplete="off"
          className="h-full w-full min-w-0 rounded-s-full bg-transparent ps-11 pe-10 text-sm outline-none placeholder:text-muted-foreground"
        />
        {kept.map(([name, kept], index) => (
          <input key={index} type="hidden" name={name} value={kept} />
        ))}
        {value && (
          <button
            type="button"
            aria-label={labels.clear}
            onClick={() => {
              setValue('');
              inputRef.current?.focus();
            }}
            className="absolute end-1 grid size-8 place-items-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <XIcon aria-hidden className="size-4" />
          </button>
        )}
      </div>

      <button
        type="button"
        aria-label={active ? interpolate(filterMessages.filters.openWithCount, { count: active }) : undefined}
        aria-haspopup="dialog"
        aria-expanded={panelOpen}
        onClick={() => {
          setPanelLoaded(true);
          setPanelOpen(true);
        }}
        className="flex shrink-0 items-center gap-2 rounded-e-full border border-s-0 border-input bg-muted px-3 text-sm font-medium outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 sm:px-4"
      >
        <span className="max-sm:sr-only">{labels.filters}</span>
        <SlidersHorizontalIcon aria-hidden className="size-5" />
        {active > 0 && (
          <span aria-hidden className="grid min-w-5 place-items-center rounded-full bg-foreground px-1 text-xs text-background">
            {active}
          </span>
        )}
      </button>
      {panelLoaded && (
        <FilterPanel
          lang={lang}
          open={panelOpen}
          onOpenChange={setPanelOpen}
          initial={{ ...(filters ?? emptyFilters), q: value }}
          messages={filterMessages}
        />
      )}
    </form>
  );
}
