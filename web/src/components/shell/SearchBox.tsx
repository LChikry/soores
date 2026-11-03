'use client';

// Client Component: the clear (×) button must appear and disappear as the
// visitor types, which needs browser state.
//
// The form itself is a plain GET form (action=/{lang}/search, name=q), so
// searching works before JavaScript loads, or without it.

import { MagnifyingGlassIcon, SlidersHorizontalIcon, XIcon } from '@phosphor-icons/react';
import { useSearchParams } from 'next/navigation';
import { useId, useRef, useState } from 'react';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';

export type SearchLabels = Pick<
  Messages['search'],
  'label' | 'placeholder' | 'clear' | 'filters' | 'filtersComingSoon'
>;

type SearchFormProps = { lang: Locale; labels: SearchLabels; defaultQuery?: string };

/**
 * Fills the field with the current ?q=. useSearchParams() can't be known when
 * the page is prerendered, so TopBar wraps this in <Suspense> and the
 * prerendered HTML shows <SearchForm> with an empty field instead.
 */
export function SearchBox({ lang, labels }: Omit<SearchFormProps, 'defaultQuery'>) {
  const query = useSearchParams().get('q') ?? '';
  // `key` re-creates the form when the query in the URL changes.
  return <SearchForm key={query} lang={lang} labels={labels} defaultQuery={query} />;
}

export function SearchForm({ lang, labels, defaultQuery = '' }: SearchFormProps) {
  const [value, setValue] = useState(defaultQuery);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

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

      {/* Filters arrive in a later release. aria-disabled (not `disabled`)
          keeps the button focusable, so keyboard users can reach the tooltip. */}
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-disabled="true"
            onClick={(event) => event.preventDefault()}
            className="flex shrink-0 cursor-not-allowed items-center gap-2 rounded-e-full border border-s-0 border-input bg-muted px-3 text-sm font-medium text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:px-4"
          >
            <span className="max-sm:sr-only">{labels.filters}</span>
            <SlidersHorizontalIcon aria-hidden className="size-5" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="bottom">{labels.filtersComingSoon}</TooltipContent>
      </Tooltip>
    </form>
  );
}
