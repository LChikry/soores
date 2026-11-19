'use client';

// Client Component: one resource or guide in a builder, with its annotation. Reordered with the Up/Down buttons
// (keyboard and screen readers) or by dragging the handle (pointer).

import {
  ArrowDownIcon,
  ArrowUpIcon,
  BookOpenTextIcon,
  DotsSixVerticalIcon,
  NotePencilIcon,
  XIcon,
} from '@phosphor-icons/react';
import { useState, type DragEvent } from 'react';

import { AnnotationEditor } from '@/components/curation/AnnotationEditor';
import { AnnotationView } from '@/components/curation/AnnotationView';
import { ThumbnailImage } from '@/components/content/ThumbnailImage';
import { Button } from '@/components/ui/button';
import { interpolate } from '@/i18n/interpolate';
import { isResourceType } from '@/lib/api/types';
import type { Entry } from '@/lib/curation/documents';
import { formatDuration } from '@/lib/format/duration';
import { hueStyle } from '@/lib/format/hue';

import type { BuilderMessages } from './messages';

export function EntryRow({
  entry,
  onChange,
  onRemove,
  onMoveUp,
  onMoveDown,
  errors = {},
  drag,
  lang,
  messages,
}: {
  entry: Entry;
  onChange: (entry: Entry) => void;
  onRemove: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  errors?: Record<string, string>; // the server's, for this item ("kind", "_item"…)
  drag?: { onDragStart: (e: DragEvent) => void; onDragOver: (e: DragEvent) => void; onDrop: (e: DragEvent) => void; onDragEnd: () => void };
  lang: string;
  messages: BuilderMessages;
}) {
  const m = messages.builder;
  const { item } = entry;
  const [editing, setEditing] = useState(false);
  const title = item.removed ? m.removedItem : (item.title ?? m.untitled);
  const target = item.type === 'GUIDE' ? ({ kind: 'guide' } as const) : ({ kind: 'resource', resourceType: item.resourceType } as const);
  const meta = [
    item.type === 'GUIDE' ? messages.contentType.guide : isResourceType(item.resourceType) ? messages.resourceType[item.resourceType] : item.resourceType,
    item.host,
    item.durationMinutes != null ? formatDuration(item.durationMinutes, messages.duration, lang) : undefined,
  ].filter(Boolean);
  const hasErrors = Object.keys(errors).length > 0;

  return (
    <div
      onDragOver={drag?.onDragOver}
      onDrop={drag?.onDrop}
      className={`grid min-w-0 grid-cols-1 gap-3 rounded-xl border bg-background p-2 ${item.removed || errors._item ? 'border-destructive/50' : ''}`}
    >
      <div className="flex items-center gap-2">
        {drag && (
          <span
            draggable
            onDragStart={drag.onDragStart}
            onDragEnd={drag.onDragEnd}
            title={interpolate(m.dragHandle, { title })}
            className="hidden cursor-grab touch-none text-muted-foreground active:cursor-grabbing sm:block"
            aria-hidden
          >
            <DotsSixVerticalIcon className="size-5" />
          </span>
        )}
        <span aria-hidden className="tint-surface tint-ink relative grid aspect-video w-20 shrink-0 place-items-center overflow-hidden rounded-md" style={hueStyle(item.id)}>
          {item.type === 'GUIDE' && <BookOpenTextIcon className="size-5" />}
          {!item.removed && item.thumbnailUrl && <ThumbnailImage src={item.thumbnailUrl} />}
        </span>
        <div className="min-w-0 flex-1">
          <p dir="auto" className={`line-clamp-2 text-sm font-medium ${item.removed ? 'text-muted-foreground italic' : ''}`}>
            {title}
          </p>
          {!item.removed && <p className="truncate text-xs text-muted-foreground">{meta.join(' · ')}</p>}
        </div>
        <div className="flex shrink-0 items-center">
          {!item.removed && (
            <Button
              type="button"
              variant={editing ? 'secondary' : 'ghost'}
              size="icon-sm"
              aria-expanded={editing}
              aria-label={`${item.type === 'GUIDE' ? m.noteOnly : m.annotate}: ${title}`}
              onClick={() => setEditing((open) => !open)}
            >
              <NotePencilIcon aria-hidden />
            </Button>
          )}
          <Button type="button" variant="ghost" size="icon-sm" disabled={!onMoveUp} aria-label={interpolate(m.moveUp, { title })} onClick={onMoveUp}>
            <ArrowUpIcon aria-hidden />
          </Button>
          <Button type="button" variant="ghost" size="icon-sm" disabled={!onMoveDown} aria-label={interpolate(m.moveDown, { title })} onClick={onMoveDown}>
            <ArrowDownIcon aria-hidden />
          </Button>
          <Button type="button" variant="ghost" size="icon-sm" aria-label={interpolate(m.remove, { title })} onClick={onRemove}>
            <XIcon aria-hidden />
          </Button>
        </div>
      </div>

      {editing || hasErrors ? (
        <div className="grid gap-3 border-t pt-3">
          <AnnotationEditor
            value={entry.annotation}
            onChange={(annotation) => onChange({ ...entry, annotation })}
            target={target}
            messages={messages.annotation}
            serverErrors={errors}
          />
          {errors._item && <p className="text-sm text-destructive">{errors._item}</p>}
          {editing && (
            <Button type="button" variant="outline" size="sm" className="w-fit rounded-full" onClick={() => setEditing(false)}>
              {m.annotateDone}
            </Button>
          )}
        </div>
      ) : (
        <AnnotationView annotation={entry.annotation} resourceType={item.resourceType} messages={messages.annotation.view} locale={lang} className="ps-1" />
      )}
    </div>
  );
}
