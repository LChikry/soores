'use client';

// Client Component: a moderator corrects a resource's details (PATCH /moderation/resources/{id}). Only the fields
// that changed are sent, with the reason the audit log requires.

import { useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';

import type { CommunityMessages } from '@/components/community/messages';
import { selectClassName, textareaClassName } from '@/components/forms/controls';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Messages } from '@/i18n/dictionaries';
import { moderateResourceMetadata, type ResourceEdit, type ResourceResponse } from '@/lib/api/generated';
import {
  getResourceOptions,
  listLanguagesOptions,
  listResourceTypesOptions,
  listSubjectsOptions,
} from '@/lib/api/generated/@tanstack/react-query.gen';
import { zCreateResourceRequest } from '@/lib/api/generated/zod.gen';
import { asProblem, problemMessage } from '@/lib/api/problem';
import { isResourceType } from '@/lib/api/types';
import { levelLabel, levelRank } from '@/lib/format/level';

export type MetadataMessages = Pick<Messages, 'level' | 'resourceType' | 'newResource'> & {
  purposeValues: Messages['resource']['purposeValues'];
};

const ENTRY = zCreateResourceRequest.shape.entryLevel.options;
const EXIT = zCreateResourceRequest.shape.exitLevel.options;
const PURPOSES = zCreateResourceRequest.shape.materialPurpose.options;

type Values = {
  title: string;
  description: string;
  subjectId: string;
  resourceType: string;
  entryLevel: ResourceResponse['entryLevel'];
  exitLevel: ResourceResponse['exitLevel'];
  materialPurpose: ResourceResponse['materialPurpose'];
  estimatedDurationMinutes: string;
  languageCode: string;
  providerName: string;
  instructors: string;
  thumbnailUrl: string;
};

function valuesOf(r: ResourceResponse): Values {
  return {
    title: r.title,
    description: r.description ?? '',
    subjectId: r.subjectId,
    resourceType: r.resourceType,
    entryLevel: r.entryLevel,
    exitLevel: r.exitLevel,
    materialPurpose: r.materialPurpose,
    estimatedDurationMinutes: r.estimatedDurationMinutes?.toString() ?? '',
    languageCode: r.language ?? '',
    providerName: r.provider ?? '',
    instructors: r.instructors ?? '',
    thumbnailUrl: r.thumbnailUrl ?? '',
  };
}

/** Only what changed, in the API's shape. */
export function changedFields(before: Values, after: Values): ResourceEdit {
  const changes: ResourceEdit = {};
  for (const key of Object.keys(after) as (keyof Values)[]) {
    if (after[key] === before[key]) continue;
    if (key === 'estimatedDurationMinutes') {
      if (after[key]) changes.estimatedDurationMinutes = Number(after[key]);
    } else {
      (changes as Record<string, string>)[key] = after[key].trim();
    }
  }
  return changes;
}

export function ResourceMetadataDialog({
  resourceId,
  messages,
  metadataMessages,
  onClose,
  onSaved,
}: {
  resourceId: string;
  messages: CommunityMessages;
  metadataMessages: MetadataMessages;
  onClose: () => void;
  onSaved: () => void;
}) {
  const resource = useQuery({ ...getResourceOptions({ path: { id: resourceId } }), staleTime: 0 });
  const subjects = useQuery(listSubjectsOptions());
  const types = useQuery(listResourceTypesOptions());
  const languages = useQuery(listLanguagesOptions());
  const ready = resource.data && subjects.data && types.data && languages.data;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{messages.moderation.editTitle}</DialogTitle>
        </DialogHeader>
        {ready ? (
          <MetadataForm
            initial={valuesOf(resource.data)}
            choices={{ subjects: subjects.data, types: types.data, languages: languages.data }}
            resourceId={resourceId}
            messages={messages}
            metadataMessages={metadataMessages}
            onSaved={() => {
              onSaved();
              onClose();
            }}
          />
        ) : (
          <div aria-hidden className="h-64 animate-pulse rounded-xl bg-muted" />
        )}
      </DialogContent>
    </Dialog>
  );
}

function MetadataForm({
  initial,
  choices,
  resourceId,
  messages,
  metadataMessages: mm,
  onSaved,
}: {
  initial: Values;
  choices: { subjects: { id: string; name: string }[]; types: { name: string }[]; languages: { code: string; name: string }[] };
  resourceId: string;
  messages: CommunityMessages;
  metadataMessages: MetadataMessages;
  onSaved: () => void;
}) {
  const m = messages.moderation;
  const n = mm.newResource;
  const id = useId();
  const [values, setValues] = useState(initial);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const set = (key: keyof Values) => (event: { target: { value: string } }) =>
    setValues((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!reason.trim()) return setError(m.reasonRequired);
    if (!/^\d*$/.test(values.estimatedDurationMinutes)) return setError(n.wholeMinutes);
    if (levelRank(values.exitLevel) < levelRank(values.entryLevel)) return setError(n.exitBelowEntry);
    const changes = changedFields(initial, values);
    if (Object.keys(changes).length === 0) return onSaved();
    setPending(true);
    setError(null);
    try {
      const { error: failure, response } = await moderateResourceMetadata({
        path: { id: resourceId },
        body: { changes, reason: reason.trim() },
      });
      if (response?.ok) onSaved();
      else setError(problemMessage(asProblem(failure), response?.status, messages.problems));
    } catch {
      setError(messages.problems.unexpected);
    } finally {
      setPending(false);
    }
  };

  const field = (key: keyof Values, label: string, input: React.ReactNode) => (
    <div className="grid gap-1.5">
      <Label htmlFor={`${id}-${key}`}>{label}</Label>
      {input}
    </div>
  );
  const select = (key: keyof Values, options: [string, string][]) => (
    <select id={`${id}-${key}`} className={selectClassName} value={values[key]} onChange={set(key)}>
      {options.map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      {field('title', m.fields.title, <Input id={`${id}-title`} dir="auto" value={values.title} onChange={set('title')} />)}
      {field(
        'description',
        m.fields.description,
        <textarea id={`${id}-description`} dir="auto" className={textareaClassName} value={values.description} onChange={set('description')} />,
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {field('subjectId', n.fieldSubject, select('subjectId', choices.subjects.map((s) => [s.id, s.name])))}
        {field(
          'resourceType',
          n.fieldType,
          select('resourceType', choices.types.map(({ name }) => [name, isResourceType(name) ? mm.resourceType[name] : name])),
        )}
        {field('entryLevel', n.fieldEntry, select('entryLevel', ENTRY.map((level) => [level, levelLabel(level, mm.level)])))}
        {field('exitLevel', n.fieldExit, select('exitLevel', EXIT.map((level) => [level, levelLabel(level, mm.level)])))}
        {field('materialPurpose', n.fieldPurpose, select('materialPurpose', PURPOSES.map((p) => [p, mm.purposeValues[p]])))}
        {field(
          'languageCode',
          n.fieldLanguage,
          select('languageCode', [['', n.noLanguage], ...choices.languages.map(({ code, name }): [string, string] => [code, name])]),
        )}
        {field(
          'estimatedDurationMinutes',
          m.fields.durationMinutes,
          <Input id={`${id}-estimatedDurationMinutes`} inputMode="numeric" value={values.estimatedDurationMinutes} onChange={set('estimatedDurationMinutes')} />,
        )}
        {field('providerName', m.fields.providerName, <Input id={`${id}-providerName`} dir="auto" value={values.providerName} onChange={set('providerName')} />)}
        {field('instructors', m.fields.instructors, <Input id={`${id}-instructors`} dir="auto" value={values.instructors} onChange={set('instructors')} />)}
        {field('thumbnailUrl', m.fields.thumbnailUrl, <Input id={`${id}-thumbnailUrl`} dir="ltr" type="url" value={values.thumbnailUrl} onChange={set('thumbnailUrl')} />)}
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${id}-reason`}>{m.reason}</Label>
        <textarea id={`${id}-reason`} dir="auto" className={textareaClassName} value={reason} onChange={(e) => setReason(e.target.value)} />
        <p className="text-xs text-muted-foreground">{m.reasonHint}</p>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="ghost">
            {m.cancel}
          </Button>
        </DialogClose>
        <Button type="submit" disabled={pending}>
          {pending ? m.working : m.confirm}
        </Button>
      </DialogFooter>
    </form>
  );
}
