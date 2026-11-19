'use client';

// Client Component: the search filters (release_2.md "Search, filters, ranking"). Opened from the search box's
// Filters button as a side panel on desktop and a bottom sheet on phones; "Show results" goes to the search page
// with the filters in the URL. Loaded only when first opened (next/dynamic in SearchBox).

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useId, useState, useSyncExternalStore } from 'react';

import { selectClassName } from '@/components/forms/controls';
import { Button } from '@/components/ui/button';
import { useDirection } from '@/components/ui/direction';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import type { Locale } from '@/i18n/config';
import {
  listLanguagesOptions,
  listResourceTypesOptions,
  listSubjectsOptions,
} from '@/lib/api/generated/@tanstack/react-query.gen';
import { isResourceType } from '@/lib/api/types';
import { languageNamer } from '@/lib/format/language';
import { levelLabel } from '@/lib/format/level';
import {
  contentTypes,
  durations,
  emptyFilters,
  entryLevels,
  exitLevels,
  filtersToSearchParams,
  purposes,
  type Duration,
  type SearchFilters,
} from '@/lib/search/filters';

import { AsyncMultiSelect } from './AsyncMultiSelect';
import type { FilterMessages } from './messages';

const wideQuery = '(min-width: 48rem)';
const subscribeWide = (onChange: () => void) => {
  const list = window.matchMedia(wideQuery);
  list.addEventListener('change', onChange);
  return () => list.removeEventListener('change', onChange);
};

export default function FilterPanel({
  lang,
  open,
  onOpenChange,
  initial,
  messages,
}: {
  lang: Locale;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: SearchFilters;
  messages: FilterMessages;
}) {
  const wide = useSyncExternalStore(subscribeWide, () => window.matchMedia(wideQuery).matches, () => true);
  const rtl = useDirection() === 'rtl';
  // Radix takes physical sides: the end of the line is the right in LTR, the left in RTL.
  const side = wide ? (rtl ? 'left' : 'right') : 'bottom';
  const m = messages.filters;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={side}
        showCloseButton={false}
        className={wide ? 'w-full gap-0 sm:max-w-md' : 'max-h-[88dvh] gap-0 rounded-t-2xl'}
      >
        <SheetHeader className="border-b">
          <SheetTitle>{m.title}</SheetTitle>
          <SheetDescription>{m.intro}</SheetDescription>
        </SheetHeader>
        {/* Mounted while open: each opening starts from the filters in the URL. */}
        {open && <FilterForm lang={lang} initial={initial} messages={messages} onDone={() => onOpenChange(false)} />}
      </SheetContent>
    </Sheet>
  );
}

function FilterForm({
  lang,
  initial,
  messages,
  onDone,
}: {
  lang: Locale;
  initial: SearchFilters;
  messages: FilterMessages;
  onDone: () => void;
}) {
  const m = messages.filters;
  const router = useRouter();
  const ids = useId();
  const [filters, setFilters] = useState(initial);
  const subjects = useQuery(listSubjectsOptions());
  const languages = useQuery(listLanguagesOptions());
  const types = useQuery(listResourceTypesOptions());
  const languageName = languageNamer(lang);
  const set = <K extends keyof SearchFilters>(key: K, value: SearchFilters[K]) => setFilters((f) => ({ ...f, [key]: value }));
  const toggle = (key: 'types' | 'languages' | 'resourceTypes', value: string) =>
    setFilters((f) => {
      const list = f[key] as string[];
      return { ...f, [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value] };
    });

  const apply = (event: React.FormEvent) => {
    event.preventDefault();
    const query = filtersToSearchParams(filters).toString();
    router.push(`/${lang}/search${query ? `?${query}` : ''}`);
    onDone();
  };

  const chip = (checked: boolean) =>
    `cursor-pointer rounded-full border px-3 py-1.5 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${
      checked ? 'border-foreground bg-foreground text-background' : 'hover:bg-accent'
    }`;

  const checkGroup = (legend: string, key: 'types' | 'languages' | 'resourceTypes', options: [string, string][]) => (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([value, label]) => {
          const checked = (filters[key] as string[]).includes(value);
          return (
            <label key={value} className={chip(checked)}>
              <input type="checkbox" className="sr-only" checked={checked} onChange={() => toggle(key, value)} />
              {label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );

  const radioGroup = <T extends string>(legend: string, name: string, value: T | undefined, options: [T | '', string][], onChange: (value: T | undefined) => void) => (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([option, label]) => {
          const checked = (value ?? '') === option;
          return (
            <label key={option || 'any'} className={chip(checked)}>
              <input type="radio" name={`${ids}-${name}`} className="sr-only" checked={checked} onChange={() => onChange(option || undefined)} />
              {label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );

  return (
    <form onSubmit={apply} className="flex min-h-0 flex-1 flex-col">
      <div className="grid flex-1 gap-6 overflow-y-auto p-4">
        {checkGroup(
          m.contentType,
          'types',
          contentTypes.map((type) => [type, messages.contentType[type]]),
        )}

        <div className="grid gap-1.5">
          <label htmlFor={`${ids}-subject`} className="text-sm font-medium">
            {m.subject}
          </label>
          <select
            id={`${ids}-subject`}
            className={selectClassName}
            value={filters.subjectId ?? ''}
            onChange={(event) => set('subjectId', event.target.value || undefined)}
          >
            <option value="">{m.anySubject}</option>
            {subjects.data?.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-1.5">
            <label htmlFor={`${ids}-entry`} className="text-sm font-medium">
              {m.entry}
            </label>
            <select
              id={`${ids}-entry`}
              className={selectClassName}
              value={filters.entryLevel ?? ''}
              onChange={(event) => set('entryLevel', (event.target.value || undefined) as SearchFilters['entryLevel'])}
            >
              <option value="">{m.anyLevel}</option>
              {entryLevels.map((level) => (
                <option key={level} value={level}>
                  {levelLabel(level, messages.level)}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1.5">
            <label htmlFor={`${ids}-exit`} className="text-sm font-medium">
              {m.exit}
            </label>
            <select
              id={`${ids}-exit`}
              className={selectClassName}
              value={filters.exitLevel ?? ''}
              onChange={(event) => set('exitLevel', (event.target.value || undefined) as SearchFilters['exitLevel'])}
            >
              <option value="">{m.anyLevel}</option>
              {exitLevels.map((level) => (
                <option key={level} value={level}>
                  {levelLabel(level, messages.level)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {radioGroup<Duration>(
          m.duration,
          'duration',
          filters.duration,
          [['', m.anyDuration], ...(Object.keys(durations) as Duration[]).map((d): [Duration, string] => [d, m.durations[d]])],
          (value) => set('duration', value),
        )}

        {radioGroup(
          m.purpose,
          'purpose',
          filters.purpose,
          [['', m.anyPurpose], ...purposes.map((p): [(typeof purposes)[number], string] => [p, messages.purposeValues[p]])],
          (value) => set('purpose', value),
        )}

        {languages.data &&
          languages.data.length > 0 &&
          checkGroup(
            m.language,
            'languages',
            languages.data.map(({ code }) => [code, languageName(code)]),
          )}

        {types.data &&
          checkGroup(
            m.resourceType,
            'resourceTypes',
            types.data.map(({ name }) => [name, isResourceType(name) ? messages.resourceType[name] : name]),
          )}

        <AsyncMultiSelect
          kind="hosts"
          label={m.host}
          placeholder={m.hostPlaceholder}
          value={filters.hosts}
          onChange={(hosts) => set('hosts', hosts)}
          messages={m}
        />
        <AsyncMultiSelect
          kind="providers"
          label={m.provider}
          placeholder={m.providerPlaceholder}
          value={filters.providers}
          onChange={(providers) => set('providers', providers)}
          messages={m}
        />
      </div>

      <SheetFooter className="flex-row border-t">
        <Button type="button" variant="ghost" className="rounded-full" onClick={() => setFilters({ ...emptyFilters, q: filters.q, sort: filters.sort })}>
          {m.clearAll}
        </Button>
        <Button type="submit" className="ms-auto rounded-full px-6">
          {m.apply}
        </Button>
      </SheetFooter>
    </form>
  );
}
