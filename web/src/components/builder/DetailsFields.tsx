'use client';

// Client Component: the fields guides and paths share (title, description, subject, levels, coverage,
// prerequisites, thumbnail). Controlled: every change goes up to the builder, which autosaves.

import { PlusIcon, XIcon } from '@phosphor-icons/react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useId, useState } from 'react';

import { selectClassName, textareaClassName } from '@/components/forms/controls';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { interpolate } from '@/i18n/interpolate';
import { listContents } from '@/lib/api/generated';
import { listSubjectsOptions } from '@/lib/api/generated/@tanstack/react-query.gen';
import type { Details, ItemRef, Prerequisite } from '@/lib/curation/documents';
import { levelLabel } from '@/lib/format/level';
import { entryLevels, exitLevels, purposes } from '@/lib/search/filters';

import type { BuilderMessages } from './messages';

export function FieldError({ id, message }: { id?: string; message?: string }) {
  return message ? (
    <p id={id} className="text-sm text-destructive">
      {message}
    </p>
  ) : null;
}

export function DetailsFields({
  value,
  onChange,
  errors,
  thumbnails,
  ownId,
  messages,
}: {
  value: Details;
  onChange: (patch: Partial<Details>) => void;
  errors: Record<string, string | undefined>; // localized, by field
  thumbnails: ItemRef[];
  ownId: string; // a guide or path can't be its own prerequisite
  messages: BuilderMessages;
}) {
  const m = messages.builder;
  const id = useId();
  const subjects = useQuery(listSubjectsOptions());
  const describe = (field: string) => (errors[field] ? { 'aria-invalid': true, 'aria-describedby': `${id}-${field}-error` } : {});

  return (
    <div className="grid gap-5">
      <div className="grid gap-1.5">
        <Label htmlFor={`${id}-title`}>{m.title}</Label>
        <Input
          id={`${id}-title`}
          dir="auto"
          maxLength={200}
          value={value.title}
          onChange={(event) => onChange({ title: event.target.value })}
          {...describe('title')}
        />
        <FieldError id={`${id}-title-error`} message={errors.title} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${id}-description`}>{m.description}</Label>
        <textarea
          id={`${id}-description`}
          dir="auto"
          maxLength={2000}
          className={`${textareaClassName} min-h-20`}
          value={value.description}
          onChange={(event) => onChange({ description: event.target.value })}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5 sm:col-span-2">
          <Label htmlFor={`${id}-subjectId`}>{m.subject}</Label>
          <select
            id={`${id}-subjectId`}
            className={selectClassName}
            value={value.subjectId ?? ''}
            onChange={(event) => onChange({ subjectId: event.target.value || undefined })}
            {...describe('subjectId')}
          >
            <option value="">{m.chooseSubject}</option>
            {subjects.data?.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
          <FieldError id={`${id}-subjectId-error`} message={errors.subjectId} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={`${id}-entryLevel`}>{m.entry}</Label>
          <select
            id={`${id}-entryLevel`}
            className={selectClassName}
            value={value.entryLevel ?? ''}
            onChange={(event) => onChange({ entryLevel: (event.target.value || undefined) as Details['entryLevel'] })}
            {...describe('entryLevel')}
          >
            <option value="">{m.chooseLevel}</option>
            {entryLevels.map((level) => (
              <option key={level} value={level}>
                {levelLabel(level, messages.level)}
              </option>
            ))}
          </select>
          <FieldError id={`${id}-entryLevel-error`} message={errors.entryLevel} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={`${id}-exitLevel`}>{m.exit}</Label>
          <select
            id={`${id}-exitLevel`}
            className={selectClassName}
            value={value.exitLevel ?? ''}
            onChange={(event) => onChange({ exitLevel: (event.target.value || undefined) as Details['exitLevel'] })}
            {...describe('exitLevel')}
          >
            <option value="">{m.chooseLevel}</option>
            {exitLevels.map((level) => (
              <option key={level} value={level}>
                {levelLabel(level, messages.level)}
              </option>
            ))}
          </select>
          <FieldError id={`${id}-exitLevel-error`} message={errors.exitLevel} />
        </div>
      </div>

      <fieldset className="grid min-w-0 gap-2" {...describe('materialPurpose')}>
        <legend className="mb-1 text-sm font-medium">{m.purpose}</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {purposes.map((purpose) => (
            <label key={purpose} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name={`${id}-purpose`}
                className="size-4 accent-primary"
                checked={value.materialPurpose === purpose}
                onChange={() => onChange({ materialPurpose: purpose })}
              />
              {messages.purposeValues[purpose]}
            </label>
          ))}
        </div>
        <FieldError id={`${id}-materialPurpose-error`} message={errors.materialPurpose} />
      </fieldset>

      <PrerequisitesField
        value={value.prerequisites}
        onChange={(prerequisites) => onChange({ prerequisites })}
        ownId={ownId}
        error={errors.prerequisites}
        messages={messages}
      />

      {thumbnails.length > 0 && (
        <div className="grid gap-1.5">
          <Label htmlFor={`${id}-thumbnail`}>{m.thumbnail}</Label>
          <select
            id={`${id}-thumbnail`}
            className={selectClassName}
            value={value.thumbnailResourceId ?? ''}
            onChange={(event) => onChange({ thumbnailResourceId: event.target.value || undefined })}
          >
            <option value="">{m.thumbnailAuto}</option>
            {thumbnails.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title ?? item.id}
              </option>
            ))}
          </select>
          <FieldError message={errors.thumbnailResourceId} />
        </div>
      )}
    </div>
  );
}

const MAX_PREREQUISITES = 10;
const toApiType = { resource: 'RESOURCE', guide: 'GUIDE', path: 'PATH' } as const;

function PrerequisitesField({
  value,
  onChange,
  ownId,
  error,
  messages,
}: {
  value: Prerequisite[];
  onChange: (next: Prerequisite[]) => void;
  ownId: string;
  error?: string;
  messages: BuilderMessages;
}) {
  const m = messages.builder;
  const id = useId();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);
  const results = useQuery({
    queryKey: ['prerequisite-search', query],
    queryFn: async () => (await listContents({ query: { q: query, limit: 8 }, throwOnError: true })).data,
    enabled: query.length >= 2,
  });
  const picked = new Set(value.map((p) => p.id));
  const options = (results.data?.items ?? []).filter((item) => !picked.has(item.id) && item.id !== ownId);

  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{m.prerequisites}</Label>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {m.prerequisitesHint}
      </p>
      {value.length > 0 && (
        <ul role="list" className="flex flex-wrap gap-2 py-1">
          {value.map((p) => (
            <li
              key={p.id}
              className={`flex max-w-full items-center gap-1 rounded-full py-1 ps-3 pe-1 text-sm ${p.removed ? 'bg-destructive/10 line-through' : 'bg-secondary'}`}
            >
              <span className="text-xs text-muted-foreground">{messages.contentType[p.type.toLowerCase() as 'resource']}</span>
              <span dir="auto" className="truncate">
                {p.title ?? m.untitled}
              </span>
              <button
                type="button"
                aria-label={interpolate(m.removeNamed, { title: p.title ?? m.untitled })}
                onClick={() => onChange(value.filter((other) => other.id !== p.id))}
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
            placeholder={m.searchContent}
            aria-describedby={`${id}-hint`}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
          />
          {query.length >= 2 && results.isSuccess && (
            <ul role="list" aria-live="polite" className="grid gap-1 rounded-lg p-1 ring-1 ring-border">
              {options.length === 0 && <li className="px-2 py-1.5 text-sm text-muted-foreground">{m.noMatches}</li>}
              {options.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange([...value, { type: toApiType[item.type], id: item.id, title: item.title }]);
                      setText('');
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-start text-sm hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <PlusIcon aria-hidden className="size-4 shrink-0" />
                    <span dir="auto" className="truncate">
                      {item.title}
                    </span>
                    <span className="ms-auto shrink-0 text-xs text-muted-foreground">{messages.contentType[item.type]}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <FieldError message={error} />
    </div>
  );
}
