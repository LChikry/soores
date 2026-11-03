'use client';

// Client Component: step 1 of adding a resource. A link goes to the API, which fetches what it can and keeps a
// draft (POST /api/v1/resources-drafts); step 2 completes it. Unfinished drafts are listed below to resume.

import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';

import { FormAlert, FormField } from '@/components/forms/FormField';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';
import { createResourceDraft, discardResourceDraft } from '@/lib/api/generated';
import {
  listMyResourceDraftsOptions,
  listMyResourceDraftsQueryKey,
} from '@/lib/api/generated/@tanstack/react-query.gen';
import { zCreateDraftRequest } from '@/lib/api/generated/zod.gen';
import { asProblem } from '@/lib/api/problem';
import { zodMessages } from '@/lib/forms/errors';

export type NewResourceMessages = Pick<Messages, 'newResource'> & { errors: Messages['auth']['errors'] };

export function NewResource({ lang, messages }: { lang: Locale; messages: NewResourceMessages }) {
  const m = messages.newResource;
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [existingId, setExistingId] = useState<string | null>(null);

  // The server's rule (1 to 2048 characters) plus the one the server checks in code: http or https only.
  const schema = useMemo(
    () => zCreateDraftRequest.extend({ url: zCreateDraftRequest.shape.url.regex(/^https?:\/\/\S+$/i, m.invalidUrl) }),
    [m.invalidUrl],
  );
  const form = useForm<{ url: string }>({
    resolver: zodResolver(schema, { error: zodMessages(messages.errors) }),
    defaultValues: { url: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async ({ url }) => {
    setFormError(null);
    setExistingId(null);
    try {
      const { data, error, response } = await createResourceDraft({ body: { url: url.trim() } });
      if (data) {
        router.push(`/${lang}/resources/new/${data.id}`);
        return;
      }
      const problem = asProblem(error);
      if (response?.status === 409 && problem.resourceId) {
        setExistingId(problem.resourceId);
      } else if (response?.status === 400) {
        // Why the server refused the link ("This website could not be found"): in English for now.
        form.setError('url', { type: 'server', message: problem.detail ?? m.invalidUrl });
      } else {
        setFormError(messages.errors.invalid);
      }
    } catch {
      setFormError(messages.errors.invalid);
    }
  });

  return (
    <div className="grid gap-10">
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        <FormField
          label={m.urlLabel}
          type="url"
          inputMode="url"
          placeholder={m.urlPlaceholder}
          autoFocus
          dir="ltr"
          error={errors.url?.message}
          {...form.register('url')}
        />
        {existingId && (
          <p role="alert" className="rounded-lg border px-3 py-2 text-sm">
            {m.alreadyExists}{' '}
            <Link href={`/${lang}/resources/${existingId}`} className="font-medium underline underline-offset-4">
              {m.viewIt}
            </Link>
          </p>
        )}
        <FormAlert>{formError}</FormAlert>
        <Button type="submit" disabled={isSubmitting} className="h-10 w-fit rounded-full px-6">
          {isSubmitting ? m.fetching : m.fetch}
        </Button>
      </form>

      <MyDrafts lang={lang} messages={m} />
    </div>
  );
}

function MyDrafts({ lang, messages: m }: { lang: Locale; messages: Messages['newResource'] }) {
  const queryClient = useQueryClient();
  const drafts = useQuery(listMyResourceDraftsOptions());
  const time = new Intl.DateTimeFormat(lang, { weekday: 'short', hour: 'numeric', minute: '2-digit' });

  const discard = async (id: string) => {
    try {
      await discardResourceDraft({ path: { id } });
    } finally {
      // Gone or not, show the list as the server has it now.
      await queryClient.invalidateQueries({ queryKey: listMyResourceDraftsQueryKey() });
    }
  };

  return (
    <section aria-labelledby="my-drafts">
      <h2 id="my-drafts" className="mb-3 text-lg font-semibold">
        {m.myDrafts}
      </h2>
      {drafts.data?.length === 0 && <p className="text-sm text-muted-foreground">{m.noDrafts}</p>}
      <ul role="list" className="grid gap-2">
        {drafts.data?.map((draft) => (
          <li key={draft.id} className="flex flex-wrap items-center gap-3 rounded-xl p-3 ring-1 ring-border">
            <div className="min-w-0 flex-1">
              <p dir="auto" className="truncate font-medium">
                {draft.title ?? draft.url}
              </p>
              <p className="text-xs text-muted-foreground">
                {draft.host} · {interpolate(m.expires, { time: time.format(new Date(draft.expiresAt)) })}
              </p>
            </div>
            <Button asChild size="sm" className="rounded-full">
              <Link href={`/${lang}/resources/new/${draft.id}`}>{m.continue}</Link>
            </Button>
            <Button size="sm" variant="ghost" className="rounded-full" onClick={() => void discard(draft.id)}>
              {m.discard}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
