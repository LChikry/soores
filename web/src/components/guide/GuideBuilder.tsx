'use client';

// Client Component: the guide builder (release_2.md "Guides", "Builders and lifecycle"). One main resource made
// into a lesson: details, the main resource and what to use from it, Markdown notes and exercises, and an ordered
// list of supplementary resources. Every change autosaves as a server-side draft; Publish checks completeness.

import { useQuery, useQueryClient } from '@tanstack/react-query';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useId, useMemo, useState, type DragEvent } from 'react';

import { AddBox } from '@/components/builder/AddBox';
import { BuilderFrame, BuilderSection } from '@/components/builder/BuilderFrame';
import { DetailsFields, FieldError } from '@/components/builder/DetailsFields';
import { EntryRow } from '@/components/builder/EntryRow';
import type { BuilderMessages } from '@/components/builder/messages';
import { textareaClassName } from '@/components/forms/controls';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { Locale } from '@/i18n/config';
import { getGuide, publishGuide, saveGuide, type GuideResponse } from '@/lib/api/generated';
import { asProblem, problemMessage } from '@/lib/api/problem';
import {
  guideFromResponse,
  guideToDocument,
  itemErrors,
  move,
  newKey,
  thumbnailChoices,
  type GuideDraft,
} from '@/lib/curation/documents';
import { localizeFieldErrors } from '@/lib/curation/fieldErrors';
import { useAutosave } from '@/lib/curation/useAutosave';

// The preview's Markdown renderer loads when the Preview tab is first opened.
const Markdown = dynamic(() => import('@/components/common/Markdown').then((mod) => mod.Markdown));

export function GuideBuilder({ id, lang, messages }: { id: string; lang: Locale; messages: BuilderMessages }) {
  const queryClient = useQueryClient();
  const [loads, setLoads] = useState(0);
  const guide = useQuery({
    queryKey: ['guide-builder', id, loads],
    queryFn: async () => (await getGuide({ path: { id }, throwOnError: true })).data,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });

  if (guide.isPending) return <BuilderSkeleton />;
  if (guide.isError) {
    return (
      <p role="alert" className="mx-auto max-w-3xl py-16 text-center text-muted-foreground">
        {messages.problems.notFound}
      </p>
    );
  }
  return (
    <Editor
      key={`${guide.data.version}-${loads}`}
      guide={guide.data}
      lang={lang}
      messages={messages}
      onReload={() => {
        void queryClient.removeQueries({ queryKey: ['guide-builder', id] });
        setLoads((n) => n + 1);
      }}
    />
  );
}

function Editor({ guide, lang, messages, onReload }: { guide: GuideResponse; lang: Locale; messages: BuilderMessages; onReload: () => void }) {
  const m = messages.builder;
  const router = useRouter();
  const ids = useId();
  const [draft, setDraft] = useState<GuideDraft>(() => guideFromResponse(guide));
  const [changes, setChanges] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const [publishErrors, setPublishErrors] = useState<Record<string, string>>({});
  const [publishProblem, setPublishProblem] = useState<string | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [announce, setAnnounce] = useState('');
  const published = guide.status === 'PUBLISHED';

  const update = (patch: Partial<GuideDraft> | ((d: GuideDraft) => GuideDraft)) => {
    setDraft((d) => (typeof patch === 'function' ? patch(d) : { ...d, ...patch }));
    setChanges((n) => n + 1);
    setPublishErrors({}); // the next Publish checks again
  };

  const autosave = useAutosave({
    initialVersion: guide.version,
    changeCount: changes,
    save: (version) => saveGuide({ path: { id: guide.id }, body: guideToDocument(draft, version) }),
  });

  // Errors from the last failed save (invalid) or publish (incomplete), localized per field.
  const serverErrors = { ...publishErrors, ...autosave.errors };
  const { fields, summary } = localizeFieldErrors(serverErrors, m.fields);
  const existing = useMemo(
    () => new Set([draft.main?.item.id, ...draft.supplements.map((s) => s.item.id)].filter((x): x is string => !!x)),
    [draft.main, draft.supplements],
  );

  const publish = async () => {
    setPublishing(true);
    setPublishProblem(null);
    try {
      // Publishing what the server has while newer changes failed to save would publish the wrong version; the
      // status line and the field errors already say why the save failed.
      if (!(await autosave.flush())) return;
      const { data, error, response } = await publishGuide({ path: { id: guide.id } });
      if (data) {
        router.push(`/${lang}/guides/${guide.id}`);
        return;
      }
      const problem = asProblem(error);
      if (problem.errors) setPublishErrors(problem.errors);
      else setPublishProblem(problemMessage(problem, response?.status, messages.problems));
    } catch {
      setPublishProblem(messages.problems.unexpected);
    } finally {
      setPublishing(false);
    }
  };

  const moveSupplement = (from: number, to: number) => {
    const entry = draft.supplements[from];
    update((d) => ({ ...d, supplements: move(d.supplements, from, to - from) }));
    if (entry) setAnnounce(`${entry.item.title ?? m.untitled}: ${to + 1}/${draft.supplements.length}`);
  };
  const dragProps = (index: number) => ({
    onDragStart: (event: DragEvent) => {
      event.dataTransfer.effectAllowed = 'move';
      setDragFrom(index);
    },
    onDragOver: (event: DragEvent) => dragFrom !== null && event.preventDefault(),
    onDrop: (event: DragEvent) => {
      event.preventDefault();
      if (dragFrom !== null && dragFrom !== index) moveSupplement(dragFrom, index);
      setDragFrom(null);
    },
    onDragEnd: () => setDragFrom(null),
  });

  return (
    <BuilderFrame
      heading={guide.status === 'DRAFT' ? m.newGuide : m.editGuide}
      status={autosave.status}
      published={published}
      publishing={publishing}
      onPublish={() => void publish()}
      onReload={onReload}
      pageHref={`/${lang}/guides/${guide.id}`}
      publishErrors={publishProblem ? [publishProblem, ...summary] : summary}
      messages={messages}
    >
      <BuilderSection id={`${ids}-details`} title={m.details}>
        <DetailsFields
          value={draft}
          onChange={(patch) => update(patch)}
          errors={fields}
          thumbnails={thumbnailChoices(draft)}
          ownId={guide.id}
          messages={messages}
        />
      </BuilderSection>

      <BuilderSection id={`${ids}-main`} title={m.mainResource} hint={m.mainResourceHint}>
        {draft.main ? (
          <EntryRow
            entry={draft.main}
            onChange={(main) => update({ main })}
            onRemove={() => update({ main: undefined, thumbnailResourceId: draft.thumbnailResourceId === draft.main?.item.id ? undefined : draft.thumbnailResourceId })}
            errors={itemErrors(
              Object.fromEntries(Object.entries(serverErrors).map(([k, v]) => [k.replace(/^mainAnnotation/, 'main.annotation').replace(/^mainResourceId$/, 'main'), v])),
              'main',
            )}
            lang={lang}
            messages={messages}
          />
        ) : (
          <>
            <AddBox
              label={m.add.resource}
              accept={['resource']}
              defaults={draft}
              existing={existing}
              onAdd={(item) => update({ main: { key: newKey(), item } })}
              lang={lang}
              messages={messages}
            />
            <FieldError message={fields.mainResourceId} />
          </>
        )}
      </BuilderSection>

      <BuilderSection id={`${ids}-body`} title={m.body} hint={m.bodyHint}>
        <Tabs defaultValue="write" className="gap-3">
          <TabsList>
            <TabsTrigger value="write">{m.write}</TabsTrigger>
            <TabsTrigger value="preview">{m.preview}</TabsTrigger>
          </TabsList>
          <TabsContent value="write">
            <textarea
              aria-labelledby={`${ids}-body`}
              aria-invalid={fields.bodyMd ? true : undefined}
              dir="auto"
              className={`${textareaClassName} min-h-64 font-mono text-sm`}
              value={draft.bodyMd}
              maxLength={50_000}
              onChange={(event) => update({ bodyMd: event.target.value })}
            />
            <FieldError message={fields.bodyMd} />
          </TabsContent>
          <TabsContent value="preview" className="min-h-64 rounded-md border p-4">
            {draft.bodyMd.trim() ? <Markdown>{draft.bodyMd}</Markdown> : <p className="text-muted-foreground">{m.previewEmpty}</p>}
          </TabsContent>
        </Tabs>
      </BuilderSection>

      <BuilderSection id={`${ids}-supplements`} title={m.supplements} hint={m.supplementsHint}>
        <ol className="grid grid-cols-1 gap-2">
          {draft.supplements.map((entry, index) => (
            <li key={entry.key} className={dragFrom === index ? 'opacity-50' : ''}>
              <EntryRow
                entry={entry}
                onChange={(next) => update((d) => ({ ...d, supplements: d.supplements.map((s, i) => (i === index ? next : s)) }))}
                onRemove={() => update((d) => ({ ...d, supplements: d.supplements.filter((_, i) => i !== index) }))}
                onMoveUp={index > 0 ? () => moveSupplement(index, index - 1) : undefined}
                onMoveDown={index < draft.supplements.length - 1 ? () => moveSupplement(index, index + 1) : undefined}
                errors={itemErrors(
                  Object.fromEntries(Object.entries(serverErrors).map(([k, v]) => [k.replace(/\.resourceId$/, ''), v])),
                  `supplements[${index}]`,
                )}
                drag={dragProps(index)}
                lang={lang}
                messages={messages}
              />
            </li>
          ))}
        </ol>
        <p role="status" className="sr-only">
          {announce}
        </p>
        <AddBox
          label={m.add.resource}
          accept={['resource']}
          defaults={draft}
          existing={existing}
          onAdd={(item) => update((d) => ({ ...d, supplements: [...d.supplements, { key: newKey(), item }] }))}
          lang={lang}
          messages={messages}
        />
      </BuilderSection>

      {!published && (
        <div className="flex justify-end">
          <Button className="rounded-full px-6" disabled={publishing || autosave.status === 'stale'} onClick={() => void publish()}>
            {publishing ? m.publishing : m.publish}
          </Button>
        </div>
      )}
    </BuilderFrame>
  );
}

export function BuilderSkeleton() {
  return (
    <div aria-hidden className="mx-auto grid max-w-3xl gap-6">
      <div className="h-12 animate-pulse rounded-xl bg-muted" />
      <div className="h-9 animate-pulse rounded-md bg-muted" />
      <div className="h-24 animate-pulse rounded-md bg-muted" />
      <div className="h-40 animate-pulse rounded-2xl bg-muted" />
    </div>
  );
}
