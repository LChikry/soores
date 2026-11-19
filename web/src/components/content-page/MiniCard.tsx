import { BookOpenTextIcon, LinkSimpleIcon, PathIcon } from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { ThumbnailImage } from '@/components/content/ThumbnailImage';
import { hueStyle } from '@/lib/format/hue';

// A compact row for lists inside content pages: "used in", related, prerequisites. No hooks: shared.

export type MiniType = 'resource' | 'guide' | 'path';
const icons = { resource: LinkSimpleIcon, guide: BookOpenTextIcon, path: PathIcon };
const segments = { resource: 'resources', guide: 'guides', path: 'paths' };

export function contentHref(lang: string, type: MiniType, id: string): string {
  return `/${lang}/${segments[type]}/${id}`;
}

export function MiniCard({
  lang,
  type,
  id,
  title,
  thumbnailUrl,
  meta,
  typeLabel,
}: {
  lang: string;
  type: MiniType;
  id: string;
  title: string;
  thumbnailUrl?: string;
  meta?: ReactNode;
  typeLabel: string;
}) {
  const Icon = icons[type];
  return (
    <Link
      href={contentHref(lang, type, id)}
      className="group flex items-center gap-3 rounded-xl p-2 ring-1 ring-border transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <span aria-hidden className="tint-surface tint-ink relative grid aspect-video w-24 shrink-0 place-items-center overflow-hidden rounded-lg" style={hueStyle(id)}>
        <Icon className="size-5 opacity-70" />
        {thumbnailUrl && <ThumbnailImage src={thumbnailUrl} />}
      </span>
      <span className="grid min-w-0 gap-0.5">
        <span dir="auto" className="line-clamp-2 text-sm font-medium">
          {title}
        </span>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Icon aria-hidden className="size-3.5" />
          {typeLabel}
          {meta}
        </span>
      </span>
    </Link>
  );
}

/** A greyed placeholder where an item was removed: no link. */
export function RemovedItem({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-dashed p-2 text-sm text-muted-foreground">
      <span aria-hidden className="aspect-video w-24 shrink-0 rounded-lg bg-muted" />
      {label}
    </div>
  );
}
