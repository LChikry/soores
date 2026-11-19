// What part of a resource to use, as the guide and path pages show it: "Watch 12:30 → 41:00", "Lessons 3–7",
// "Read: Introduction, Chapter 2", then the author's note. No hooks, so Server and Client Components can use it.

import { NoteIcon, PlayCircleIcon, ListNumbersIcon, BookOpenIcon } from '@phosphor-icons/react/ssr';

import type { Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';
import type { Annotation } from '@/lib/api/generated';
import { formatClock } from '@/lib/curation/annotations';

/** The annotation's typed part in words, or null when it has none. */
export function describeAnnotation(
  annotation: Annotation | undefined,
  resourceType: string | undefined,
  m: Messages['annotation']['view'],
  locale: string,
): string | null {
  if (!annotation?.kind) return null;
  switch (annotation.kind) {
    case 'TIME_RANGE': {
      const { startSeconds: start, endSeconds: end } = annotation;
      if (start != null && end != null) return interpolate(m.between, { start: formatClock(start), end: formatClock(end) });
      if (start != null) return interpolate(m.from, { start: formatClock(start) });
      if (end != null) return interpolate(m.until, { end: formatClock(end) });
      return null;
    }
    case 'ITEM_RANGE': {
      const template = resourceType === 'course' ? m.lessons : resourceType === 'playlist' ? m.videos : m.items;
      return interpolate(template, { from: annotation.fromItem ?? '?', to: annotation.toItem ?? '?' });
    }
    case 'SECTIONS':
      return interpolate(m.read, { sections: new Intl.ListFormat(locale).format(annotation.sections ?? []) });
  }
}

const icons = { TIME_RANGE: PlayCircleIcon, ITEM_RANGE: ListNumbersIcon, SECTIONS: BookOpenIcon };

export function AnnotationView({
  annotation,
  resourceType,
  messages,
  locale,
  className = '',
}: {
  annotation: Annotation | undefined;
  resourceType?: string;
  messages: Messages['annotation']['view'];
  locale: string;
  className?: string;
}) {
  const typed = describeAnnotation(annotation, resourceType, messages, locale);
  if (!typed && !annotation?.note) return null;
  const Icon = annotation?.kind ? icons[annotation.kind] : null;
  return (
    <div className={`grid gap-1 text-sm ${className}`}>
      {typed && (
        <p className="inline-flex items-center gap-1.5 font-medium" dir="auto">
          {Icon && <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />}
          {/* Clock times read left to right in every language. */}
          <bdi>{typed}</bdi>
        </p>
      )}
      {annotation?.note && (
        <p className="flex items-start gap-1.5 text-muted-foreground" dir="auto">
          <NoteIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span className="whitespace-pre-line">{annotation.note}</span>
        </p>
      )}
    </div>
  );
}
