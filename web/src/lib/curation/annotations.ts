// Typed annotations on guide and path items (release_2.md "Typed annotations"): which kinds fit a resource type,
// the clock format the time inputs accept ("1:02:03"), and the same checks the server makes, so the builders can
// show a mistake next to the field before saving.

import type { Annotation } from '@/lib/api/generated';

export type AnnotationKind = NonNullable<Annotation['kind']>;

export const NOTE_MAX = 500;
export const SECTIONS_MAX = 20;

/** The resource types each kind fits (the server's AnnotationKind). */
const fitting: Record<AnnotationKind, readonly string[]> = {
  TIME_RANGE: ['podcast', 'panel talk', 'tutorial', 'exercise'],
  ITEM_RANGE: ['playlist', 'course'],
  SECTIONS: ['article', 'tutorial', 'exercise'],
};

/** The kinds an author may pick for a resource of this type, in a stable order. */
export function kindsFor(resourceType: string | undefined): AnnotationKind[] {
  const type = resourceType?.toLowerCase();
  if (!type) return [];
  return (Object.keys(fitting) as AnnotationKind[]).filter((kind) => fitting[kind].includes(type));
}

/**
 * "1:02:03" → 3723, "12:30" → 750, "90" → 90 (seconds). Each part after the first must be 0–59.
 * Returns null for anything else, and undefined for an empty field (an open end).
 */
export function parseClock(text: string): number | null | undefined {
  const value = text.trim();
  if (!value) return undefined;
  if (!/^\d+(:\d{1,2}){0,2}$/.test(value)) return null;
  const parts = value.split(':').map(Number);
  if (parts.slice(1).some((part) => part > 59)) return null;
  return parts.reduce((total, part) => total * 60 + part, 0);
}

/** 3723 → "1:02:03", 750 → "12:30", 5 → "0:05". */
export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = total % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(rest)}` : `${minutes}:${pad(rest)}`;
}

export type AnnotationError =
  | 'kindNotAllowed'
  | 'endBeforeStart'
  | 'rangeIncomplete'
  | 'toBeforeFrom'
  | 'sectionsEmpty'
  | 'tooManySections'
  | 'noteTooLong'
  | 'guideNoteOnly';

/**
 * The server's checks (Annotations.java), keyed like its error map ("kind", "endSeconds"…), so a 422 from the
 * server and a check here land on the same field. `resourceType` undefined = a guide inside a path (note only).
 */
export function validateAnnotation(
  annotation: Annotation | undefined,
  target: { kind: 'resource'; resourceType: string | undefined } | { kind: 'guide' },
): Partial<Record<'kind' | 'endSeconds' | 'toItem' | 'fromItem' | 'sections' | 'note', AnnotationError>> {
  const errors: ReturnType<typeof validateAnnotation> = {};
  if (!annotation) return errors;
  if ((annotation.note?.length ?? 0) > NOTE_MAX) errors.note = 'noteTooLong';
  if (!annotation.kind) return errors;
  if (target.kind === 'guide') {
    errors.kind = 'guideNoteOnly';
    return errors;
  }
  if (!kindsFor(target.resourceType).includes(annotation.kind)) {
    errors.kind = 'kindNotAllowed';
    return errors;
  }
  switch (annotation.kind) {
    case 'TIME_RANGE':
      if (annotation.startSeconds != null && annotation.endSeconds != null && annotation.startSeconds >= annotation.endSeconds) {
        errors.endSeconds = 'endBeforeStart';
      }
      break;
    case 'ITEM_RANGE':
      if (annotation.fromItem == null || annotation.toItem == null) errors.fromItem = 'rangeIncomplete';
      else if (annotation.fromItem > annotation.toItem) errors.toItem = 'toBeforeFrom';
      break;
    case 'SECTIONS': {
      const sections = annotation.sections ?? [];
      if (sections.length === 0 || sections.some((section) => !section.trim())) errors.sections = 'sectionsEmpty';
      else if (sections.length > SECTIONS_MAX) errors.sections = 'tooManySections';
      break;
    }
  }
  return errors;
}

/**
 * What the server stores: only the fields of the chosen kind, trimmed, and nothing at all for an empty annotation.
 * Sent with every save so a switched kind doesn't leave stale fields behind.
 */
export function cleanAnnotation(annotation: Annotation | undefined): Annotation | undefined {
  if (!annotation) return undefined;
  const note = annotation.note?.trim() || undefined;
  let clean: Annotation;
  switch (annotation.kind) {
    case 'TIME_RANGE':
      clean = { kind: 'TIME_RANGE', startSeconds: annotation.startSeconds, endSeconds: annotation.endSeconds, note };
      break;
    case 'ITEM_RANGE':
      clean = { kind: 'ITEM_RANGE', fromItem: annotation.fromItem, toItem: annotation.toItem, note };
      break;
    case 'SECTIONS':
      clean = { kind: 'SECTIONS', sections: annotation.sections?.map((section) => section.trim()), note };
      break;
    default:
      clean = { note };
  }
  return clean.kind || clean.note ? clean : undefined;
}

/** Seconds of a time range with both ends, else undefined (the item then counts for the whole resource). */
export function effectiveSeconds(annotation: Annotation | undefined): number | undefined {
  if (annotation?.kind !== 'TIME_RANGE') return undefined;
  const { startSeconds, endSeconds } = annotation;
  return startSeconds != null && endSeconds != null && endSeconds > startSeconds ? endSeconds - startSeconds : undefined;
}
