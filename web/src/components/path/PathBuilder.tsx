'use client';

// Client Component: the path builder (release_2.md "Paths", "Builders and lifecycle"). Ordered sections of ordered
// items (resources and guides, never paths). Items move within and across sections with Up/Down (keyboard) or by
// dragging; a resource takes a typed annotation, a guide a note. Same autosave and publish as the guide builder.

import { ArrowDownIcon, ArrowUpIcon, TrashIcon } from '@phosphor-icons/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useId, useMemo, useState, type DragEvent } from 'react';

import { AddBox } from '@/components/builder/AddBox';
import { BuilderFrame, BuilderSection } from '@/components/builder/BuilderFrame';
import { DetailsFields, FieldError } from '@/components/builder/DetailsFields';
import { EntryRow } from '@/components/builder/EntryRow';
import type { BuilderMessages } from '@/components/builder/messages';
import { textareaClassName } from '@/components/forms/controls';
import { BuilderSkeleton } from '@/components/guide/GuideBuilder';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Locale } from '@/i18n/config';
import { interpolate } from '@/i18n/interpolate';
import { getPath, publishPath, savePath, type PathResponse } from '@/lib/api/generated';
import { asProblem, problemMessage } from '@/lib/api/problem';
import {
  itemErrors,
  move,
  moveItem,
  newKey,
  pathFromResponse,
  pathToDocument,
  stepItem,
  thumbnailChoices,
  type PathDraft,
  type Section,
} from '@/lib/curation/documents';
import { localizeFieldErrors } from '@/lib/curation/fieldErrors';
import { useAutosave } from '@/lib/curation/useAutosave';

type At = { section: number; index: number };

export function PathBuilder({ id, lang, messages }: { id: string; lang: Locale; messages: BuilderMessages }) {
  const queryClient = useQueryClient();
  const [loads, setLoads] = useState(0);
  const path = useQuery({
    queryKey: ['path-builder', id, loads],
    queryFn: async () => (await getPath({ path: { id }, throwOnError: true })).data,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });

  if (path.isPending) return <BuilderSkeleton />;
  if (path.isError) {
    return (
      <p role="alert" className="mx-auto max-w-3xl py-16 text-center text-muted-foreground">
        {messages.problems.notFound}
      </p>
    );
  }
  return (
    <Editor
      key={`${path.data.version}-${loads}`}
      path={path.data}
      lang={lang}
      messages={messages}
      onReload={() => {
        void queryClient.removeQueries({ queryKey: ['path-builder', id] });
        setLoads((n) => n + 1);
      }}
    />
  );
}

function Editor({ path, lang, messages, onReload }: { path: PathResponse; lang: Locale; messages: BuilderMessages; onReload: () => void }) {
  const m = messages.builder;
  const router = useRouter();
  const ids = useId();
  const [draft, setDraft] = useState<PathDraft>(() => {
    const initial = pathFromResponse(path);
    // A new path starts with one empty section to fill.
    return initial.sections.length ? initial : { ...initial, sections: [{ key: newKey(), title: '', description: '', items: [] }] };
  });
  const [changes, setChanges] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const [publishErrors, setPublishErrors] = useState<Record<string, string>>({});
  const [publishProblem, setPublishProblem] = useState<string | null>(null);
  const [dragFrom, setDragFrom] = useState<At | null>(null);
  const [announce, setAnnounce] = useState('');
  const published = path.status === 'PUBLISHED';

  const update = (change: (d: PathDraft) => PathDraft) => {
    setDraft(change);
    setChanges((n) => n + 1);
    setPublishErrors({}); // the next Publish checks again
  };
  const setSections = (change: (sections: Section[]) => Section[]) => update((d) => ({ ...d, sections: change(d.sections) }));

  const autosave = useAutosave({
    initialVersion: path.version,
    changeCount: changes,
    save: (version) => savePath({ path: { id: path.id }, body: pathToDocument(draft, version) }),
  });
  const serverErrors = { ...publishErrors, ...autosave.errors };
  const { fields, summary } = localizeFieldErrors(serverErrors, m.fields);
  const existing = useMemo(() => new Set(draft.sections.flatMap((s) => s.items.map((e) => e.item.id))), [draft.sections]);

  const publish = async () => {
    setPublishing(true);
    setPublishProblem(null);
    try {
      if (!(await autosave.flush())) return;
      const { data, error, response } = await publishPath({ path: { id: path.id } });
      if (data) {
        router.push(`/${lang}/paths/${path.id}`);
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

  const moveTo = (from: At, to: At) => {
    const entry = draft.sections[from.section]?.items[from.index];
    setSections((sections) => moveItem(sections, from, to));
    if (entry) {
      setAnnounce(interpolate(m.moved, { title: entry.item.title ?? m.untitled, position: to.index + 1, section: to.section + 1 }));
    }
  };
  const step = (at: At, direction: -1 | 1) => {
    const to = stepItem(draft.sections, at, direction);
    if (to) moveTo(at, to);
  };
  const drag = (at: At) => ({
    onDragStart: (event: DragEvent) => {
      event.dataTransfer.effectAllowed = 'move';
      setDragFrom(at);
    },
    onDragOver: (event: DragEvent) => dragFrom && event.preventDefault(),
    onDrop: (event: DragEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (dragFrom && (dragFrom.section !== at.section || dragFrom.index !== at.index)) moveTo(dragFrom, at);
      setDragFrom(null);
    },
    onDragEnd: () => setDragFrom(null),
  });

  return (
    <BuilderFrame
      heading={path.status === 'DRAFT' ? m.newPath : m.editPath}
      status={autosave.status}
      published={published}
      publishing={publishing}
      onPublish={() => void publish()}
      onReload={onReload}
      pageHref={`/${lang}/paths/${path.id}`}
      publishErrors={publishProblem ? [publishProblem, ...summary] : summary}
      messages={messages}
    >
      <BuilderSection id={`${ids}-details`} title={m.details}>
        <DetailsFields
          value={draft}
          onChange={(patch) => update((d) => ({ ...d, ...patch }))}
          errors={fields}
          thumbnails={thumbnailChoices(draft)}
          ownId={path.id}
          messages={messages}
        />
      </BuilderSection>

      <BuilderSection id={`${ids}-sections`} title={m.sections} hint={m.sectionsHint}>
        <FieldError message={fields.sections ?? fields.items} />
        <ol className="grid grid-cols-1 gap-6">
          {draft.sections.map((section, s) => {
            const number = s + 1;
            const sectionError = serverErrors[`sections[${s}]`];
            return (
              <li key={section.key}>
                <fieldset
                  className={`grid min-w-0 grid-cols-1 gap-3 rounded-2xl border p-3 sm:p-4 ${sectionError ? 'border-destructive/50' : ''}`}
                  onDragOver={(event) => dragFrom && event.preventDefault()}
                  onDrop={(event) => {
                    // Dropped on the section itself (not on an item): to its end.
                    event.preventDefault();
                    if (dragFrom) moveTo(dragFrom, { section: s, index: section.items.length - (dragFrom.section === s ? 1 : 0) });
                    setDragFrom(null);
                  }}
                >
                  <legend className="sr-only">{interpolate(m.section, { number })}</legend>
                  <div className="flex items-center gap-2">
                    <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-sm font-semibold">
                      {number}
                    </span>
                    <div className="grid min-w-0 flex-1 gap-1">
                      <Label htmlFor={`${ids}-s${section.key}-title`} className="sr-only">
                        {`${m.sectionTitle} ${number}`}
                      </Label>
                      <Input
                        id={`${ids}-s${section.key}-title`}
                        dir="auto"
                        maxLength={200}
                        placeholder={interpolate(m.section, { number })}
                        value={section.title}
                        onChange={(event) => setSections((list) => list.map((x, i) => (i === s ? { ...x, title: event.target.value } : x)))}
                        className="font-medium"
                      />
                    </div>
                    <Button type="button" variant="ghost" size="icon-sm" disabled={s === 0} aria-label={interpolate(m.moveSectionUp, { number })} onClick={() => setSections((list) => move(list, s, -1))}>
                      <ArrowUpIcon aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={s === draft.sections.length - 1}
                      aria-label={interpolate(m.moveSectionDown, { number })}
                      onClick={() => setSections((list) => move(list, s, 1))}
                    >
                      <ArrowDownIcon aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={interpolate(m.deleteSection, { number })}
                      onClick={() => setSections((list) => list.filter((_, i) => i !== s))}
                    >
                      <TrashIcon aria-hidden />
                    </Button>
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor={`${ids}-s${section.key}-description`} className="text-xs text-muted-foreground">
                      {m.sectionDescription}
                    </Label>
                    <textarea
                      id={`${ids}-s${section.key}-description`}
                      dir="auto"
                      rows={2}
                      maxLength={1000}
                      className={`${textareaClassName} min-h-14`}
                      value={section.description}
                      onChange={(event) => setSections((list) => list.map((x, i) => (i === s ? { ...x, description: event.target.value } : x)))}
                    />
                  </div>

                  {section.items.length === 0 ? (
                    <p className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground">{m.emptySection}</p>
                  ) : (
                    <ol className="grid grid-cols-1 gap-2">
                      {section.items.map((entry, index) => {
                        const at = { section: s, index };
                        return (
                          <li key={entry.key} className={dragFrom?.section === s && dragFrom.index === index ? 'opacity-50' : ''}>
                            <EntryRow
                              entry={entry}
                              onChange={(next) =>
                                setSections((list) => list.map((x, i) => (i === s ? { ...x, items: x.items.map((e, j) => (j === index ? next : e)) } : x)))
                              }
                              onRemove={() => setSections((list) => list.map((x, i) => (i === s ? { ...x, items: x.items.filter((_, j) => j !== index) } : x)))}
                              onMoveUp={stepItem(draft.sections, at, -1) ? () => step(at, -1) : undefined}
                              onMoveDown={stepItem(draft.sections, at, 1) ? () => step(at, 1) : undefined}
                              errors={itemErrors(
                                Object.fromEntries(Object.entries(serverErrors).map(([k, v]) => [k.replace(/\.refId$/, ''), v])),
                                `sections[${s}].items[${index}]`,
                              )}
                              drag={drag(at)}
                              lang={lang}
                              messages={messages}
                            />
                          </li>
                        );
                      })}
                    </ol>
                  )}
                  {sectionError && <p className="text-sm text-destructive">{interpolate(m.fields.emptySection, { number })}</p>}
                  <AddBox
                    label={m.add.item}
                    accept={['resource', 'guide']}
                    defaults={draft}
                    existing={existing}
                    onAdd={(item) => setSections((list) => list.map((x, i) => (i === s ? { ...x, items: [...x.items, { key: newKey(), item }] } : x)))}
                    lang={lang}
                    messages={messages}
                  />
                </fieldset>
              </li>
            );
          })}
        </ol>
        <p role="status" className="sr-only">
          {announce}
        </p>
        <Button
          type="button"
          variant="outline"
          className="w-fit rounded-full"
          onClick={() => setSections((list) => [...list, { key: newKey(), title: '', description: '', items: [] }])}
        >
          {m.addSection}
        </Button>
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
