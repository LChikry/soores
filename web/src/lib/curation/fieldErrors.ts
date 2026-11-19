// The server's 422 field map (code "incomplete" on publish, "invalid" on save) in the builder's words: one message
// per detail field, shown next to it, and a de-duplicated list for the summary above the form.

import type { Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';

type FieldMessages = Messages['builder']['fields'];

const detailFields = ['title', 'subjectId', 'entryLevel', 'exitLevel', 'materialPurpose', 'mainResourceId', 'bodyMd', 'sections', 'items', 'thumbnailResourceId'] as const;
type DetailField = (typeof detailFields)[number] | 'prerequisites' | 'supplements';

export function localizeFieldErrors(
  errors: Record<string, string>,
  m: FieldMessages,
): { fields: Partial<Record<DetailField, string>>; summary: string[] } {
  const fields: Partial<Record<DetailField, string>> = {};
  const summary = new Set<string>();
  for (const key of Object.keys(errors)) {
    let message: string;
    const emptySection = /^sections\[(\d+)\]$/.exec(key);
    if ((detailFields as readonly string[]).includes(key)) {
      message = m[key as (typeof detailFields)[number]];
      fields[key as DetailField] = message;
    } else if (emptySection) {
      message = interpolate(m.emptySection, { number: Number(emptySection[1]) + 1 });
    } else if (/\.refId$|\.resourceId$/.test(key)) {
      message = m.removedItem;
    } else if (key.startsWith('prerequisites')) {
      message = m.prerequisites;
      fields.prerequisites = message;
    } else if (key.startsWith('supplements')) {
      message = m.supplements;
    } else {
      message = m.other;
    }
    summary.add(message);
  }
  return { fields, summary: [...summary] };
}
