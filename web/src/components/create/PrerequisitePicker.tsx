'use client';

// Client Component: search existing resources by title and pick the ones to know first (FR-RES-01).

import { PlusIcon, XIcon } from '@phosphor-icons/react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useId, useState } from 'react';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';
import { listResourcesOptions } from '@/lib/api/generated/@tanstack/react-query.gen';

export type PickedResource = { id: string; title: string };

const MAX_PREREQUISITES = 10; // the server's limit too (@Size on CreateResourceRequest.prerequisiteIds)

export function PrerequisitePicker({
  value,
  onChange,
  messages: m,
}: {
  value: PickedResource[];
  onChange: (next: PickedResource[]) => void;
  messages: Messages['newResource'];
}) {
  const id = useId();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');

  // Search once typing pauses, not on every key.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);

  const results = useQuery({
    ...listResourcesOptions({ query: { q: query, limit: 8 } }),
    enabled: query.length >= 2,
  });
  const picked = new Set(value.map((resource) => resource.id));
  const options = (results.data?.items ?? []).filter((resource) => !picked.has(resource.id));

  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{m.fieldPrerequisites}</Label>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {m.prerequisitesHint}
      </p>

      {value.length > 0 && (
        <ul role="list" className="flex flex-wrap gap-2 py-1">
          {value.map((resource) => (
            <li key={resource.id} className="flex max-w-full items-center gap-1 rounded-full bg-secondary py-1 ps-3 pe-1 text-sm">
              <span dir="auto" className="truncate">
                {resource.title}
              </span>
              <button
                type="button"
                aria-label={interpolate(m.remove, { title: resource.title })}
                onClick={() => onChange(value.filter((other) => other.id !== resource.id))}
                className="rounded-full p-1 hover:bg-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <XIcon aria-hidden className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {value.length < MAX_PREREQUISITES && (
        <>
          <Input
            id={id}
            type="search"
            value={text}
            placeholder={m.searchResources}
            aria-describedby={`${id}-hint`}
            onChange={(event) => setText(event.target.value)}
            // Enter would submit the whole form; here it means nothing.
            onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
          />
          {query.length >= 2 && results.isSuccess && (
            <ul role="list" aria-live="polite" className="grid gap-1 rounded-lg p-1 ring-1 ring-border">
              {options.length === 0 && <li className="px-2 py-1.5 text-sm text-muted-foreground">{m.noMatches}</li>}
              {options.map((resource) => (
                <li key={resource.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange([...value, { id: resource.id, title: resource.title }]);
                      setText('');
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-start text-sm hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <PlusIcon aria-hidden className="size-4 shrink-0" />
                    <span dir="auto" className="truncate">
                      {resource.title}
                    </span>
                    <span className="ms-auto shrink-0 text-xs text-muted-foreground">{resource.host}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
