import type { CSSProperties } from 'react';

// Hues spread around the color wheel. Picking from a short list keeps
// neighboring cards visibly different, which a raw `hash % 360` doesn't.
const HUES = [25, 60, 100, 150, 185, 220, 255, 290, 330] as const;

/** Maps an id to a hue (0–359). The same id always gets the same hue. */
export function hueFromId(id: string): number {
  // FNV-1a: a tiny, well-spread string hash.
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return HUES[(hash >>> 0) % HUES.length];
}

/** Inline style that sets `--hue`, read by the tint utilities in globals.css. */
export function hueStyle(id: string): CSSProperties {
  return { '--hue': hueFromId(id) } as CSSProperties;
}
