// Names the components use for the generated API types (./generated, from the server's OpenAPI description).

import type { ContentCard, ContentPage, Contributor, Ref } from './generated';

export type { ContentCard, ContentPage, Contributor, Ref };
export type ContentType = ContentCard['type'];
export type EntryLevel = ContentCard['entryLevel'];
export type ExitLevel = ContentCard['exitLevel'];

/** Cards per request, on the server and in the browser (the API allows up to 50). Divisible by 1, 2, 3 and 4 columns. */
export const PAGE_SIZE = 24;

/** The resource types seeded in V2__resources.sql; the API sends them as plain strings. */
export const resourceTypes = ['course', 'article', 'playlist', 'podcast', 'panel talk', 'tutorial', 'exercise'] as const;
export type ResourceType = (typeof resourceTypes)[number];

export function isResourceType(value: string | undefined): value is ResourceType {
  return (resourceTypes as readonly (string | undefined)[]).includes(value);
}
