'use client';

// Client Component: the builders' one input (release_2.md "Builders and lifecycle"): paste a URL or type to search.
// - A search hit, or a link already on Soores, is added at once.
// - A new link goes through the existing draft flow (POST /resources-drafts fetches what it can); a compact card
//   asks for the title and type, with subject, levels and coverage taken from the guide or path; POST /resources
//   creates it and it is added, all without leaving the builder.

import { LinkSimpleIcon, MagnifyingGlassIcon, PlusIcon, WarningIcon } from '@phosphor-icons/react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useId, useState } from 'react';

import { ThumbnailImage } from '@/components/content/ThumbnailImage';
import { selectClassName } from '@/components/forms/controls';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  createResource,
  createResourceDraft,
  getResource,
  listContents,
  type ContentCard,
  type DraftResponse,
  type ResourceResponse,
} from '@/lib/api/generated';
import { listResourceTypesOptions, listSubjectsOptions } from '@/lib/api/generated/@tanstack/react-query.gen';
import { asProblem, problemMessage } from '@/lib/api/problem';
import { isResourceType } from '@/lib/api/types';
import type { Details, ItemRef } from '@/lib/curation/documents';
import { formatDuration } from '@/lib/format/duration';
import { hueStyle } from '@/lib/format/hue';
import { levelLabel, levelRank } from '@/lib/format/level';
import { entryLevels, exitLevels, purposes } from '@/lib/search/filters';

import type { BuilderMessages } from './messages';

const URL_PATTERN = /^https?:\/\/\S+$/i;

export function fromResource(resource: ResourceResponse): ItemRef {
  return {
    type: 'RESOURCE',
    id: resource.id,
    title: resource.title,
    resourceType: resource.resourceType,
    host: resource.host,
    thumbnailUrl: resource.thumbnailUrl,
    durationMinutes: resource.estimatedDurationMinutes,
    removed: resource.status === 'REMOVED',
  };
}

function fromCard(card: ContentCard): ItemRef {
  return {
    type: card.type === 'guide' ? 'GUIDE' : 'RESOURCE',
    id: card.id,
    title: card.title,
    resourceType: card.resourceType,
    host: card.hosts[0],
    thumbnailUrl: card.thumbnailUrl,
    durationMinutes: card.estimatedDurationMinutes,
    itemCount: card.itemCount,
    removed: false,
  };
}

export function AddBox({
  label,
  accept,
  defaults,
  existing,
  onAdd,
  lang,
  messages,
}: {
  label: string;
  accept: ('resource' | 'guide')[];
  defaults: Pick<Details, 'subjectId' | 'entryLevel' | 'exitLevel' | 'materialPurpose'>;
  existing: Set<string>; // ids already in the builder
  onAdd: (item: ItemRef) => void;
  lang: string;
  messages: BuilderMessages;
}) {
  const m = messages.builder.add;
  const id = useId();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<DraftResponse | null>(null);
  const isUrl = URL_PATTERN.test(text.trim());

  useEffect(() => {
    const timer = setTimeout(() => setQuery(isUrl ? '' : text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text, isUrl]);

  const results = useQuery({
    queryKey: ['builder-search', accept, query],
    queryFn: async () => (await listContents({ query: { q: query, type: accept, limit: 8 }, throwOnError: true })).data,
    enabled: query.length >= 2,
  });
  const options = (results.data?.items ?? []).filter((item) => !existing.has(item.id));

  const add = (item: ItemRef) => {
    if (existing.has(item.id)) {
      setNotice(m.alreadyAdded);
      return;
    }
    onAdd(item);
    setText('');
    setQuery('');
    setDraft(null);
    setError(null);
    setNotice(null);
  };

  const submitLink = async () => {
    const url = text.trim();
    if (!URL_PATTERN.test(url)) {
      setError(m.invalidUrl);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { data, error: failure, response } = await createResourceDraft({ body: { url } });
      const problem = asProblem(failure);
      if (data) {
        setDraft(data);
      } else if (response?.status === 409 && problem.resourceId) {
        // Already on Soores: add it as it is.
        const existingResource = await getResource({ path: { id: problem.resourceId } });
        if (existingResource.data) add(fromResource(existingResource.data));
        else setError(messages.problems.notFound);
      } else if (response?.status === 400) {
        setError(problem.detail ?? m.invalidUrl);
      } else {
        setError(problemMessage(problem, response?.status, messages.problems));
      }
    } catch {
      setError(messages.problems.unexpected);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-w-0 grid-cols-1 gap-2 rounded-2xl border border-dashed p-3">
      <Label htmlFor={id} className="flex items-center gap-2">
        <PlusIcon aria-hidden className="size-4" />
        {label}
      </Label>
      <div className="relative">
        {isUrl ? (
          <LinkSimpleIcon aria-hidden className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        ) : (
          <MagnifyingGlassIcon aria-hidden className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        )}
        <Input
          id={id}
          role="combobox"
          aria-expanded={options.length > 0 && !isUrl && query.length >= 2}
          aria-controls={`${id}-results`}
          aria-autocomplete="list"
          aria-activedescendant={options[active] ? `${id}-option-${active}` : undefined}
          aria-describedby={`${id}-hint`}
          autoComplete="off"
          className="ps-9"
          placeholder={m.placeholder}
          value={text}
          disabled={busy || !!draft}
          onChange={(event) => {
            setText(event.target.value);
            setActive(0);
            setError(null);
            setNotice(null);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setActive((i) => Math.min(i + 1, options.length - 1));
            } else if (event.key === 'ArrowUp') {
              event.preventDefault();
              setActive((i) => Math.max(i - 1, 0));
            } else if (event.key === 'Enter') {
              event.preventDefault();
              if (isUrl) void submitLink();
              else if (options[active]) add(fromCard(options[active]));
            } else if (event.key === 'Escape') {
              setText('');
            }
          }}
        />
      </div>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {m.hint}
      </p>

      {isUrl && !draft && (
        <Button type="button" size="sm" className="w-fit rounded-full" disabled={busy} onClick={() => void submitLink()}>
          {busy ? m.fetching : m.confirm}
        </Button>
      )}

      <div aria-live="polite">
        {!isUrl && query.length >= 2 && results.isFetching && !results.data && <p className="text-sm text-muted-foreground">{m.searching}</p>}
        {!isUrl && query.length >= 2 && results.isSuccess && options.length === 0 && <p className="text-sm text-muted-foreground">{m.noResults}</p>}
        {notice && <p className="text-sm text-muted-foreground">{notice}</p>}
        {error && (
          <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
            <WarningIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
            {error}
          </p>
        )}
      </div>

      {!isUrl && options.length > 0 && query.length >= 2 && (
        <ul id={`${id}-results`} role="listbox" aria-label={label} className="grid gap-1">
          {options.map((card, index) => (
            <li
              key={card.id}
              id={`${id}-option-${index}`}
              role="option"
              aria-selected={index === active}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => add(fromCard(card))}
              className={`flex cursor-pointer items-center gap-3 rounded-lg p-1.5 text-sm ${index === active ? 'bg-accent' : 'hover:bg-accent/60'}`}
            >
              <span aria-hidden className="tint-surface relative aspect-video w-16 shrink-0 overflow-hidden rounded-md" style={hueStyle(card.id)}>
                {card.thumbnailUrl && <ThumbnailImage src={card.thumbnailUrl} />}
              </span>
              <span className="grid min-w-0">
                <span dir="auto" className="truncate font-medium">
                  {card.title}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {messages.contentType[card.type]}
                  {card.hosts[0] && ` · ${card.hosts[0]}`}
                  {card.estimatedDurationMinutes != null && ` · ${formatDuration(card.estimatedDurationMinutes, messages.duration, lang)}`}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}

      {draft && (
        <NewResourceCard
          draft={draft}
          defaults={defaults}
          messages={messages}
          onCancel={() => {
            setDraft(null);
            setText('');
          }}
          onCreated={(resource) => add(fromResource(resource))}
        />
      )}
    </div>
  );
}

/** The inline card for a link new to Soores: confirm the title and type, adjust what came from the guide or path. */
function NewResourceCard({
  draft,
  defaults,
  messages,
  onCancel,
  onCreated,
}: {
  draft: DraftResponse;
  defaults: Pick<Details, 'subjectId' | 'entryLevel' | 'exitLevel' | 'materialPurpose'>;
  messages: BuilderMessages;
  onCancel: () => void;
  onCreated: (resource: ResourceResponse) => void;
}) {
  const m = messages.builder;
  const id = useId();
  const types = useQuery(listResourceTypesOptions());
  const subjects = useQuery(listSubjectsOptions());
  const [values, setValues] = useState({
    title: draft.title ?? '',
    resourceType: '',
    subjectId: defaults.subjectId ?? '',
    entryLevel: defaults.entryLevel ?? '',
    exitLevel: defaults.exitLevel ?? '',
    materialPurpose: defaults.materialPurpose ?? '',
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof values) => (event: { target: { value: string } }) => setValues((v) => ({ ...v, [key]: event.target.value }));

  const create = async () => {
    const { title, resourceType, subjectId, entryLevel, exitLevel, materialPurpose } = values;
    if (!title.trim() || !resourceType || !subjectId || !entryLevel || !exitLevel || !materialPurpose) {
      setError(m.add.fillAll);
      return;
    }
    if (levelRank(exitLevel as (typeof exitLevels)[number]) < levelRank(entryLevel as (typeof entryLevels)[number])) {
      setError(m.fields.exitLevel);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { data, error: failure, response } = await createResource({
        body: {
          draftId: draft.id,
          title: title.trim(),
          resourceType,
          subjectId,
          entryLevel: entryLevel as (typeof entryLevels)[number],
          exitLevel: exitLevel as (typeof exitLevels)[number],
          materialPurpose: materialPurpose as (typeof purposes)[number],
          languageCode: draft.language,
          estimatedDurationMinutes: draft.estimatedDurationMinutes,
          instructors: draft.instructors,
        },
      });
      const problem = asProblem(failure);
      if (data) onCreated(data);
      else if (response?.status === 409 && problem.resourceId) {
        const existing = await getResource({ path: { id: problem.resourceId } });
        if (existing.data) onCreated(existing.data);
      } else setError(problemMessage(problem, response?.status, messages.problems));
    } catch {
      setError(messages.problems.unexpected);
    } finally {
      setBusy(false);
    }
  };

  const select = (key: keyof typeof values, label: string, placeholder: string, options: [string, string][]) => (
    <div className="grid gap-1">
      <Label htmlFor={`${id}-${key}`} className="text-xs">
        {label}
      </Label>
      <select id={`${id}-${key}`} className={selectClassName} value={values[key]} onChange={set(key)}>
        <option value="">{placeholder}</option>
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div role="group" aria-labelledby={`${id}-heading`} className="grid gap-3 rounded-xl bg-muted/50 p-3">
      <div className="flex gap-3">
        <span aria-hidden className="tint-surface relative aspect-video w-24 shrink-0 overflow-hidden rounded-md" style={hueStyle(draft.host)}>
          {draft.thumbnailUrl && <ThumbnailImage src={draft.thumbnailUrl} />}
        </span>
        <div className="min-w-0 text-sm">
          <p id={`${id}-heading`} className="font-medium">
            {m.add.newLink}
          </p>
          <p dir="ltr" className="truncate text-xs text-muted-foreground">
            {draft.url}
          </p>
        </div>
      </div>
      {!draft.urlValid && <p className="text-sm text-amber-700 dark:text-amber-400">{m.add.unreachable}</p>}
      <div className="grid gap-1">
        <Label htmlFor={`${id}-title`} className="text-xs">
          {m.add.title}
        </Label>
        <Input id={`${id}-title`} dir="auto" value={values.title} onChange={set('title')} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {select(
          'resourceType',
          m.add.type,
          m.add.chooseType,
          (types.data ?? []).map(({ name }) => [name, isResourceType(name) ? messages.resourceType[name] : name]),
        )}
        {select('subjectId', m.subject, m.chooseSubject, (subjects.data ?? []).map((s) => [s.id, s.name]))}
        {select('entryLevel', m.entry, m.chooseLevel, entryLevels.map((l) => [l, levelLabel(l, messages.level)]))}
        {select('exitLevel', m.exit, m.chooseLevel, exitLevels.map((l) => [l, levelLabel(l, messages.level)]))}
        {select('materialPurpose', m.purpose, m.purpose, purposes.map((p) => [p, messages.purposeValues[p]]))}
      </div>
      <p className="text-xs text-muted-foreground">{m.add.detailsFromGuide}</p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="button" size="sm" className="rounded-full" disabled={busy} onClick={() => void create()}>
          {busy ? m.add.adding : m.add.confirm}
        </Button>
        <Button type="button" size="sm" variant="ghost" className="rounded-full" onClick={onCancel}>
          {m.add.cancel}
        </Button>
      </div>
    </div>
  );
}
