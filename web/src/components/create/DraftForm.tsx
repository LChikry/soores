'use client';

// Client Component: step 2 of adding a resource. Shows what was fetched for the draft, asks for what only a
// contributor can tell (subject, levels, coverage, prerequisites…) and publishes it (POST /api/v1/resources).
// The rules come from the generated zod schema (the server's annotations); the server checks them again.

import { WarningIcon } from '@phosphor-icons/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import * as z from 'zod';

import { ThumbnailImage } from '@/components/content/ThumbnailImage';
import { FormAlert, FormField } from '@/components/forms/FormField';
import { selectClassName, textareaClassName } from '@/components/forms/controls';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';
import {
  createResource,
  type DraftResponse,
  type LanguageResponse,
  type ResourceTypeResponse,
  type SubjectResponse,
} from '@/lib/api/generated';
import {
  getResourceDraftOptions,
  listLanguagesOptions,
  listResourceTypesOptions,
  listSubjectsOptions,
} from '@/lib/api/generated/@tanstack/react-query.gen';
import { zCreateResourceRequest } from '@/lib/api/generated/zod.gen';
import { asProblem } from '@/lib/api/problem';
import { isResourceType } from '@/lib/api/types';
import { showServerFieldErrors, zodMessages } from '@/lib/forms/errors';
import { hueStyle } from '@/lib/format/hue';
import { languageNamer } from '@/lib/format/language';
import { levelLabel, levelRank } from '@/lib/format/level';

import { PrerequisitePicker, type PickedResource } from './PrerequisitePicker';

export type DraftMessages = Pick<Messages, 'newResource' | 'level' | 'resourceType'> & {
  errors: Messages['auth']['errors'];
  purposeValues: Messages['resource']['purposeValues'];
};

const fields = zCreateResourceRequest.shape;
const ENTRY_LEVELS = fields.entryLevel.options;
const EXIT_LEVELS = fields.exitLevel.options;
const PURPOSES = fields.materialPurpose.options;

/** The generated request schema, adapted to what the inputs hold: text, and '' for "nothing chosen yet". */
function formSchema(m: Messages['newResource']) {
  return zCreateResourceRequest
    .omit({ draftId: true, prerequisiteIds: true, estimatedDurationMinutes: true })
    .extend({
      title: z.string().trim().min(1).max(500), // optional in the API (it keeps the fetched one); the form shows it
      description: z.string().optional(),
      estimatedDurationMinutes: z.string().regex(/^\d*$/, m.wholeMinutes),
      languageCode: z.string(), // '' = not given
      subtitleLanguageCodes: z.array(z.string()),
    })
    .refine((values) => levelRank(values.exitLevel) >= levelRank(values.entryLevel), {
      path: ['exitLevel'],
      message: m.exitBelowEntry,
    });
}
type FormInput = z.input<ReturnType<typeof formSchema>>;
type FormOutput = z.output<ReturnType<typeof formSchema>>;

export function DraftForm({ lang, draftId, messages }: { lang: Locale; draftId: string; messages: DraftMessages }) {
  const m = messages.newResource;
  const draft = useQuery({ ...getResourceDraftOptions({ path: { id: draftId } }), retry: false, staleTime: Infinity });
  // The choices too: a <select> only shows its starting value (the fetched language) if its options are there.
  const subjects = useQuery(listSubjectsOptions());
  const types = useQuery(listResourceTypesOptions());
  const languages = useQuery(listLanguagesOptions());

  if (draft.isPending || subjects.isPending || types.isPending || languages.isPending) return <DraftFormSkeleton />;
  if (draft.isError || subjects.isError || types.isError || languages.isError) {
    // 404: expired, already published, or someone else's.
    return (
      <div role="alert" className="grid justify-items-start gap-4">
        <p>{draft.isError && asProblem(draft.error).status === 404 ? m.draftGone : messages.errors.invalid}</p>
        <Button asChild variant="outline" className="rounded-full">
          <Link href={`/${lang}/resources/new`}>{m.backToNew}</Link>
        </Button>
      </div>
    );
  }
  const choices = { subjects: subjects.data, types: types.data, languages: languages.data };
  return <Form lang={lang} draft={draft.data} choices={choices} messages={messages} />;
}

type Choices = {
  subjects: SubjectResponse[];
  types: ResourceTypeResponse[];
  languages: LanguageResponse[];
};

function Form({
  lang,
  draft,
  choices,
  messages,
}: {
  lang: Locale;
  draft: DraftResponse;
  choices: Choices;
  messages: DraftMessages;
}) {
  const m = messages.newResource;
  const router = useRouter();
  const queryClient = useQueryClient();
  const ids = useId();
  const [formError, setFormError] = useState<string | null>(null);
  const [prerequisites, setPrerequisites] = useState<PickedResource[]>([]);

  const languageName = useMemo(() => languageNamer(lang), [lang]);

  const schema = useMemo(() => formSchema(m), [m]);
  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(schema, { error: zodMessages(messages.errors) }),
    defaultValues: {
      title: draft.title ?? '',
      description: draft.description ?? '',
      subjectId: '',
      resourceType: '',
      entryLevel: '' as FormInput['entryLevel'],
      exitLevel: '' as FormInput['exitLevel'],
      materialPurpose: '' as FormInput['materialPurpose'],
      providerName: '',
      instructors: draft.instructors ?? '',
      languageCode: draft.language ?? '',
      estimatedDurationMinutes: draft.estimatedDurationMinutes?.toString() ?? '',
      subtitleLanguageCodes: [],
    },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      const { data, error, response } = await createResource({
        body: {
          ...values,
          draftId: draft.id,
          // '' removes what was fetched, so a contributor can clear a wrong value.
          description: values.description?.trim() ?? '',
          instructors: values.instructors?.trim() ?? '',
          providerName: values.providerName?.trim() || undefined,
          estimatedDurationMinutes: values.estimatedDurationMinutes ? Number(values.estimatedDurationMinutes) : undefined,
          prerequisiteIds: prerequisites.map((resource) => resource.id),
        },
      });
      if (data) {
        // Lists in this tab (Explore, search, drafts) are out of date now.
        await queryClient.invalidateQueries();
        router.push(`/${lang}/resources/${data.id}`);
        return;
      }
      const problem = asProblem(error);
      if (response?.status === 409 && problem.resourceId) {
        router.push(`/${lang}/resources/${problem.resourceId}`); // someone published the same link meanwhile
      } else if (response?.status === 404) {
        setFormError(m.draftGone);
      } else if (!showServerFieldErrors(problem, form.setError, ['title', 'subjectId', 'exitLevel'], messages.errors)) {
        setFormError(problem.detail ?? messages.errors.invalid);
      }
    } catch {
      setFormError(messages.errors.invalid);
    }
  });

  const errorProps = (name: keyof FormInput) => {
    const message = errors[name]?.message;
    return {
      'aria-invalid': message ? true : undefined,
      'aria-describedby': message ? `${ids}-${name}-error` : undefined,
    } as const;
  };
  const fieldError = (name: keyof FormInput) =>
    errors[name]?.message ? (
      <p id={`${ids}-${name}-error`} className="text-sm text-destructive">
        {errors[name]?.message}
      </p>
    ) : null;

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6">
      {/* What we fetched. */}
      <div className="flex gap-4 rounded-2xl p-3 ring-1 ring-border">
        <div
          className="tint-surface relative aspect-video w-36 shrink-0 overflow-hidden rounded-xl"
          style={hueStyle(draft.host)}
        >
          {draft.thumbnailUrl && <ThumbnailImage src={draft.thumbnailUrl} />}
        </div>
        <div className="min-w-0 text-sm">
          <p className="text-muted-foreground">{interpolate(m.fetched, { host: draft.host })}</p>
          <a href={draft.url} target="_blank" rel="noopener noreferrer" dir="ltr" className="block truncate underline underline-offset-4">
            {draft.url}
          </a>
        </div>
      </div>
      {!draft.urlValid && (
        <p className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm">
          <WarningIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
          {m.unreachable}
        </p>
      )}

      <FormField label={m.fieldTitle} dir="auto" error={errors.title?.message} {...form.register('title')} />

      <div className="grid gap-1.5">
        <Label htmlFor={`${ids}-description`}>{m.fieldDescription}</Label>
        <textarea id={`${ids}-description`} dir="auto" className={textareaClassName} {...form.register('description')} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor={`${ids}-subject`}>{m.fieldSubject}</Label>
          <select id={`${ids}-subject`} className={selectClassName} {...errorProps('subjectId')} {...form.register('subjectId')}>
            <option value="">{m.chooseSubject}</option>
            {choices.subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
          {fieldError('subjectId')}
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={`${ids}-type`}>{m.fieldType}</Label>
          <select id={`${ids}-type`} className={selectClassName} {...errorProps('resourceType')} {...form.register('resourceType')}>
            <option value="">{m.chooseType}</option>
            {choices.types.map(({ name }) => (
              <option key={name} value={name}>
                {isResourceType(name) ? messages.resourceType[name] : name}
              </option>
            ))}
          </select>
          {fieldError('resourceType')}
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={`${ids}-entry`}>{m.fieldEntry}</Label>
          <select id={`${ids}-entry`} className={selectClassName} {...errorProps('entryLevel')} {...form.register('entryLevel')}>
            <option value="">{m.chooseLevel}</option>
            {ENTRY_LEVELS.map((level) => (
              <option key={level} value={level}>
                {levelLabel(level, messages.level)}
              </option>
            ))}
          </select>
          {fieldError('entryLevel')}
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={`${ids}-exit`}>{m.fieldExit}</Label>
          <select id={`${ids}-exit`} className={selectClassName} {...errorProps('exitLevel')} {...form.register('exitLevel')}>
            <option value="">{m.chooseLevel}</option>
            {EXIT_LEVELS.map((level) => (
              <option key={level} value={level}>
                {levelLabel(level, messages.level)}
              </option>
            ))}
          </select>
          {fieldError('exitLevel')}
        </div>
      </div>

      <fieldset className="grid gap-2" {...errorProps('materialPurpose')}>
        <legend className="mb-1 text-sm font-medium">{m.fieldPurpose}</legend>
        {PURPOSES.map((purpose) => (
          <label key={purpose} className="flex items-center gap-2 text-sm">
            <input type="radio" value={purpose} className="size-4 accent-primary" {...form.register('materialPurpose')} />
            {messages.purposeValues[purpose]}
          </label>
        ))}
        {fieldError('materialPurpose')}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label={m.fieldInstructors}
          dir="auto"
          error={errors.instructors?.message}
          {...form.register('instructors')}
        />
        <div className="grid gap-1.5">
          <Label htmlFor={`${ids}-language`}>{m.fieldLanguage}</Label>
          <select id={`${ids}-language`} className={selectClassName} {...form.register('languageCode')}>
            <option value="">{m.noLanguage}</option>
            {choices.languages.map(({ code }) => (
              <option key={code} value={code}>
                {languageName(code)}
              </option>
            ))}
          </select>
        </div>
        <FormField
          label={m.fieldProvider}
          hint={m.providerHint}
          dir="auto"
          error={errors.providerName?.message}
          {...form.register('providerName')}
        />
        <FormField
          label={m.fieldDuration}
          inputMode="numeric"
          error={errors.estimatedDurationMinutes?.message}
          {...form.register('estimatedDurationMinutes')}
        />
      </div>

      {choices.languages.length > 0 && (
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-medium">{m.fieldSubtitles}</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {choices.languages.map(({ code }) => (
              <label key={code} className="flex items-center gap-2 text-sm">
                <input type="checkbox" value={code} className="size-4 accent-primary" {...form.register('subtitleLanguageCodes')} />
                {languageName(code)}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <PrerequisitePicker value={prerequisites} onChange={setPrerequisites} messages={m} />

      <FormAlert>{formError}</FormAlert>
      <Button type="submit" disabled={isSubmitting} className="h-10 w-fit rounded-full px-6">
        {isSubmitting ? m.publishing : m.publish}
      </Button>
    </form>
  );
}

export function DraftFormSkeleton() {
  return (
    <div aria-hidden className="grid gap-6">
      <div className="h-24 animate-pulse rounded-2xl bg-muted" />
      <div className="h-9 animate-pulse rounded-md bg-muted" />
      <div className="h-28 animate-pulse rounded-md bg-muted" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="h-9 animate-pulse rounded-md bg-muted" />
        <div className="h-9 animate-pulse rounded-md bg-muted" />
      </div>
    </div>
  );
}
