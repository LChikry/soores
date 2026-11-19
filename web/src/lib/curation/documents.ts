// The builders' working copy of a guide or path, and how it maps to the API: GET answers resolved items
// (GuideResponse, PathResponse), PUT takes ids (GuideDocument, PathDocument). Pure functions, tested.

import type {
  Annotation,
  GuideDocument,
  GuideResponse,
  PathDocument,
  PathResponse,
  PrerequisiteView,
  ResourceItem,
} from '@/lib/api/generated';

import { cleanAnnotation } from './annotations';

type Level = GuideDocument['entryLevel'];
type ExitLevel = GuideDocument['exitLevel'];
type Purpose = GuideDocument['materialPurpose'];

/** What a builder shows for a resource or guide it holds. */
export type ItemRef = {
  type: 'RESOURCE' | 'GUIDE';
  id: string;
  title?: string;
  resourceType?: string; // resources: decides which annotation kinds fit
  host?: string;
  thumbnailUrl?: string;
  durationMinutes?: number;
  itemCount?: number; // guides
  removed: boolean;
};

export type Prerequisite = { type: 'RESOURCE' | 'GUIDE' | 'PATH'; id: string; title?: string; removed?: boolean };

export type Details = {
  title: string;
  description: string;
  subjectId?: string;
  entryLevel?: Level;
  exitLevel?: ExitLevel;
  materialPurpose?: Purpose;
  prerequisites: Prerequisite[];
  thumbnailResourceId?: string;
};

export type Entry = { key: string; item: ItemRef; annotation?: Annotation };

export type GuideDraft = Details & {
  main?: Entry;
  bodyMd: string;
  supplements: Entry[];
};

export type Section = { key: string; title: string; description: string; items: Entry[] };
export type PathDraft = Details & { sections: Section[] };

let counter = 0;
/** A key for React lists that stays with an item while it moves. */
export function newKey(): string {
  counter += 1;
  return `k${counter}-${Math.random().toString(36).slice(2, 7)}`;
}

export function resourceRef(item: ResourceItem): ItemRef {
  return {
    type: 'RESOURCE',
    id: item.id,
    title: item.title,
    resourceType: item.resourceType,
    host: item.host,
    thumbnailUrl: item.thumbnailUrl,
    durationMinutes: item.durationMinutes,
    removed: item.removed,
  };
}

function prerequisites(views: PrerequisiteView[]): Prerequisite[] {
  return views.map((p) => ({ type: p.type, id: p.id, title: p.title, removed: p.removed }));
}

function details(r: GuideResponse | PathResponse): Details {
  return {
    title: r.title ?? '',
    description: r.description ?? '',
    subjectId: r.subjectId,
    entryLevel: r.entryLevel,
    exitLevel: r.exitLevel,
    materialPurpose: r.materialPurpose,
    prerequisites: prerequisites(r.prerequisites),
    thumbnailResourceId: r.thumbnailResourceId,
  };
}

export function guideFromResponse(r: GuideResponse): GuideDraft {
  return {
    ...details(r),
    main: r.mainResource ? { key: newKey(), item: resourceRef(r.mainResource), annotation: r.mainAnnotation } : undefined,
    bodyMd: r.bodyMd ?? '',
    supplements: r.supplements.map((s) => ({ key: newKey(), item: resourceRef(s.resource), annotation: s.annotation })),
  };
}

export function pathFromResponse(r: PathResponse): PathDraft {
  return {
    ...details(r),
    sections: r.sections.map((section) => ({
      key: newKey(),
      title: section.title ?? '',
      description: section.description ?? '',
      items: section.items.map((view) => ({
        key: newKey(),
        annotation: view.annotation,
        item:
          view.type === 'GUIDE'
            ? {
                type: 'GUIDE',
                id: view.guide?.id ?? view.id,
                title: view.guide?.title,
                thumbnailUrl: view.guide?.thumbnailUrl,
                durationMinutes: view.guide?.durationMinutes,
                itemCount: view.guide?.itemCount,
                removed: view.removed,
              }
            : view.resource
              ? resourceRef(view.resource)
              : { type: 'RESOURCE', id: view.id, removed: true },
      })),
    })),
  };
}

const text = (value: string) => value.trim() || undefined;

function detailsDocument(d: Details) {
  return {
    title: text(d.title),
    description: text(d.description),
    subjectId: d.subjectId,
    entryLevel: d.entryLevel,
    exitLevel: d.exitLevel,
    materialPurpose: d.materialPurpose,
    prerequisites: d.prerequisites.map(({ type, id }) => ({ type, id })),
    thumbnailResourceId: d.thumbnailResourceId,
  };
}

export function guideToDocument(d: GuideDraft, version: number): GuideDocument {
  return {
    ...detailsDocument(d),
    version,
    bodyMd: d.bodyMd.trim() ? d.bodyMd : undefined,
    mainResourceId: d.main?.item.id,
    mainAnnotation: cleanAnnotation(d.main?.annotation),
    supplements: d.supplements.map((s) => ({ resourceId: s.item.id, annotation: cleanAnnotation(s.annotation) })),
  };
}

export function pathToDocument(d: PathDraft, version: number): PathDocument {
  return {
    ...detailsDocument(d),
    version,
    sections: d.sections.map((section) => ({
      title: text(section.title),
      description: text(section.description),
      items: section.items.map((entry) => ({
        type: entry.item.type,
        refId: entry.item.id,
        // A guide inside a path takes a note only.
        annotation: cleanAnnotation(entry.item.type === 'GUIDE' ? (entry.annotation?.note ? { note: entry.annotation.note } : undefined) : entry.annotation),
      })),
    })),
  };
}

/** The resources a guide or path holds: the thumbnail may be any of theirs. */
export function thumbnailChoices(draft: GuideDraft | PathDraft): ItemRef[] {
  const entries = 'sections' in draft ? draft.sections.flatMap((s) => s.items) : [draft.main, ...draft.supplements].filter((e): e is Entry => !!e);
  const seen = new Set<string>();
  return entries
    .map((e) => e.item)
    .filter((item) => item.type === 'RESOURCE' && !item.removed && item.thumbnailUrl && !seen.has(item.id) && seen.add(item.id));
}

/** Moves one element of a list by `offset` (−1 up, +1 down); out-of-range moves leave the list as it is. */
export function move<T>(list: T[], index: number, offset: number): T[] {
  const target = index + offset;
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item!);
  return next;
}

/**
 * Moves a path item to another place, in its section or another one. `to.index` is the position in the target
 * section after the item has left its own.
 */
export function moveItem(sections: Section[], from: { section: number; index: number }, to: { section: number; index: number }): Section[] {
  const entry = sections[from.section]?.items[from.index];
  if (!entry || !sections[to.section]) return sections;
  const without = sections.map((section, s) =>
    s === from.section ? { ...section, items: section.items.filter((_, i) => i !== from.index) } : section,
  );
  const target = without[to.section]!;
  const index = Math.max(0, Math.min(to.index, target.items.length));
  return without.map((section, s) =>
    s === to.section ? { ...section, items: [...section.items.slice(0, index), entry, ...section.items.slice(index)] } : section,
  );
}

/**
 * Where an item goes when moved one step up or down with the keyboard: within its section, and across into the
 * neighbouring section at its edges. Null when it can't go further.
 */
export function stepItem(sections: Section[], at: { section: number; index: number }, direction: -1 | 1): { section: number; index: number } | null {
  const count = sections[at.section]?.items.length ?? 0;
  const index = at.index + direction;
  if (index >= 0 && index < count) return { section: at.section, index };
  const section = at.section + direction;
  if (section < 0 || section >= sections.length) return null;
  return { section, index: direction === 1 ? 0 : sections[section]!.items.length };
}

/** The server's 422 field map, split per builder area: "sections[1].items[0].annotation.kind" → section 1, item 0. */
export function itemErrors(errors: Record<string, string>, prefix: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [field, message] of Object.entries(errors)) {
    if (field.startsWith(`${prefix}.annotation.`)) result[field.slice(prefix.length + '.annotation.'.length)] = message;
    else if (field === prefix || field.startsWith(`${prefix}.`)) result._item = message;
  }
  return result;
}
