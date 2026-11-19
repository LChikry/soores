'use client';

// Client Component: edits the typed annotation of one builder item (release_2.md "Typed annotations"). The kinds
// offered depend on the resource's type; a guide inside a path takes a note only. Mistakes show next to the field
// as the author types; the server checks the same rules on save.

import { PlusIcon, XIcon } from '@phosphor-icons/react';
import { useId, useState } from 'react';

import { textareaClassName } from '@/components/forms/controls';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';
import type { Annotation } from '@/lib/api/generated';
import {
  formatClock,
  kindsFor,
  NOTE_MAX,
  parseClock,
  SECTIONS_MAX,
  validateAnnotation,
  type AnnotationKind,
} from '@/lib/curation/annotations';

export type AnnotationTarget = { kind: 'resource'; resourceType: string | undefined } | { kind: 'guide' };

export function AnnotationEditor({
  value,
  onChange,
  target,
  messages: m,
  serverErrors = {},
}: {
  value: Annotation | undefined;
  onChange: (next: Annotation | undefined) => void;
  target: AnnotationTarget;
  messages: Messages['annotation'];
  serverErrors?: Record<string, string>; // the server's 422 messages, keyed "kind", "endSeconds"…
}) {
  const id = useId();
  const kinds = target.kind === 'resource' ? kindsFor(target.resourceType) : [];
  const annotation = value ?? {};
  const errors = validateAnnotation(value, target);
  const errorFor = (field: keyof typeof errors) =>
    errors[field] ? m.errors[errors[field]!] : serverErrors[field] ? serverErrors[field] : undefined;
  const update = (patch: Partial<Annotation>) => onChange({ ...annotation, ...patch });

  const setKind = (kind: AnnotationKind | '') => {
    if (!kind) return onChange(annotation.note ? { note: annotation.note } : undefined);
    if (kind === 'SECTIONS') return onChange({ kind, sections: annotation.sections?.length ? annotation.sections : [''], note: annotation.note });
    onChange({ kind, note: annotation.note });
  };

  return (
    <fieldset className="grid min-w-0 gap-3">
      <legend className="sr-only">{m.legend}</legend>
      {kinds.length > 0 && (
        <div className="grid gap-1.5">
          <span id={`${id}-kind`} className="text-sm font-medium">
            {m.kind}
          </span>
          <div role="radiogroup" aria-labelledby={`${id}-kind`} className="flex flex-wrap gap-2">
            {(['', ...kinds] as const).map((kind) => {
              const checked = (annotation.kind ?? '') === kind;
              return (
                <label
                  key={kind || 'none'}
                  className={`cursor-pointer rounded-full border px-3 py-1 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${
                    checked ? 'border-foreground bg-foreground text-background' : 'hover:bg-accent'
                  }`}
                >
                  <input
                    type="radio"
                    name={`${id}-kind`}
                    value={kind}
                    checked={checked}
                    onChange={() => setKind(kind)}
                    className="sr-only"
                  />
                  {kind ? m.kinds[kind] : m.none}
                </label>
              );
            })}
          </div>
          <FieldError message={errorFor('kind')} />
        </div>
      )}
      {target.kind === 'guide' && <FieldError message={errorFor('kind')} />}

      {annotation.kind === 'TIME_RANGE' && (
        <div className="grid gap-1.5">
          <div className="grid grid-cols-2 gap-3">
            <ClockInput label={m.start} seconds={annotation.startSeconds} invalidMessage={m.clockInvalid} hintId={`${id}-clock`} onChange={(startSeconds) => update({ startSeconds })} />
            <ClockInput
              label={m.end}
              seconds={annotation.endSeconds}
              invalidMessage={m.clockInvalid}
              hintId={`${id}-clock`}
              error={errorFor('endSeconds')}
              onChange={(endSeconds) => update({ endSeconds })}
            />
          </div>
          <p id={`${id}-clock`} className="text-xs text-muted-foreground">
            {m.clockHint}
          </p>
        </div>
      )}

      {annotation.kind === 'ITEM_RANGE' && (
        <div className="grid grid-cols-2 gap-3">
          <NumberInput label={m.fromItem} value={annotation.fromItem} error={errorFor('fromItem')} onChange={(fromItem) => update({ fromItem })} />
          <NumberInput label={m.toItem} value={annotation.toItem} error={errorFor('toItem')} onChange={(toItem) => update({ toItem })} />
        </div>
      )}

      {annotation.kind === 'SECTIONS' && (
        <SectionList
          sections={annotation.sections ?? ['']}
          messages={m}
          error={errorFor('sections')}
          onChange={(sections) => update({ sections })}
        />
      )}

      <div className="grid gap-1.5">
        <Label htmlFor={`${id}-note`}>{m.note}</Label>
        <textarea
          id={`${id}-note`}
          dir="auto"
          rows={2}
          maxLength={NOTE_MAX}
          className={`${textareaClassName} min-h-16`}
          value={annotation.note ?? ''}
          aria-describedby={`${id}-note-hint`}
          aria-invalid={errorFor('note') ? true : undefined}
          onChange={(event) => {
            const note = event.target.value;
            if (!annotation.kind && !note) onChange(undefined);
            else update({ note });
          }}
        />
        <p id={`${id}-note-hint`} className="text-xs text-muted-foreground">
          {m.noteHint}
        </p>
        <FieldError message={errorFor('note')} />
      </div>
    </fieldset>
  );
}

function FieldError({ message, id }: { message?: string; id?: string }) {
  return message ? (
    <p id={id} className="text-sm text-destructive">
      {message}
    </p>
  ) : null;
}

/** A clock field ("1:02:03"). Keeps what is typed; reports seconds only when it parses. */
function ClockInput({
  label,
  seconds,
  invalidMessage,
  hintId,
  error,
  onChange,
}: {
  label: string;
  seconds: number | undefined;
  invalidMessage: string;
  hintId: string;
  error?: string;
  onChange: (seconds: number | undefined) => void;
}) {
  const id = useId();
  const [text, setText] = useState(seconds == null ? '' : formatClock(seconds));
  const parsed = parseClock(text);
  const message = parsed === null ? invalidMessage : error;
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        dir="ltr"
        inputMode="numeric"
        placeholder="0:00"
        value={text}
        aria-invalid={message ? true : undefined}
        aria-describedby={[hintId, message && `${id}-error`].filter(Boolean).join(' ')}
        onChange={(event) => {
          setText(event.target.value);
          const next = parseClock(event.target.value);
          if (next !== null) onChange(next);
        }}
        onBlur={() => parsed != null && setText(formatClock(parsed))}
      />
      <FieldError id={`${id}-error`} message={message} />
    </div>
  );
}

function NumberInput({
  label,
  value,
  error,
  onChange,
}: {
  label: string;
  value: number | undefined;
  error?: string;
  onChange: (value: number | undefined) => void;
}) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="number"
        min={1}
        step={1}
        inputMode="numeric"
        value={value ?? ''}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => {
          const next = event.target.valueAsNumber;
          onChange(Number.isInteger(next) && next >= 1 ? next : undefined);
        }}
      />
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

function SectionList({
  sections,
  messages: m,
  error,
  onChange,
}: {
  sections: string[];
  messages: Messages['annotation'];
  error?: string;
  onChange: (sections: string[]) => void;
}) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={`${id}-label`} aria-describedby={`${id}-hint`} className="grid gap-1.5">
      <span id={`${id}-label`} className="text-sm font-medium">
        {m.sections}
      </span>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {m.sectionsHint}
      </p>
      <ol className="grid gap-2">
        {sections.map((section, index) => {
          const label = interpolate(m.section, { number: index + 1 });
          return (
            <li key={index} className="flex items-center gap-2">
              <Input
                dir="auto"
                aria-label={label}
                value={section}
                maxLength={200}
                onChange={(event) => onChange(sections.map((s, i) => (i === index ? event.target.value : s)))}
              />
              {sections.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={interpolate(m.removeSection, { number: index + 1 })}
                  onClick={() => onChange(sections.filter((_, i) => i !== index))}
                >
                  <XIcon aria-hidden />
                </Button>
              )}
            </li>
          );
        })}
      </ol>
      {sections.length < SECTIONS_MAX && (
        <Button type="button" variant="outline" size="sm" className="w-fit gap-1.5 rounded-full" onClick={() => onChange([...sections, ''])}>
          <PlusIcon aria-hidden />
          {m.addSection}
        </Button>
      )}
      <FieldError message={error} />
    </div>
  );
}
