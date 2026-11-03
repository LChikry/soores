// Proposed shape of the API's content card DTO (to mirror in Spring Boot).

export type ContentType = 'resource' | 'guide' | 'path';
export type Level = 0 | 1 | 2 | 3 | 4; // Newcomer … Expert
export type ExitLevel = Exclude<Level, 0>; // exit is never Newcomer
export type ResourceType =
  | 'course'
  | 'article'
  | 'playlist'
  | 'podcast'
  | 'panel talk'
  | 'tutorial'
  | 'exercise';

export interface Ref {
  id: string;
  name: string;
}

export interface ContributorSummary {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface ContentCard {
  id: string; // ULID
  type: ContentType;
  title: string;
  thumbnailUrl: string | null;
  subject: Ref;
  entryLevel: Level;
  exitLevel: ExitLevel;
  resourceType: ResourceType | null; // null for paths
  host: Ref | null; // null for paths
  itemCount: number | null; // paths only
  estimatedDurationSeconds: number;
  rankingScore: number;
  reviewCount: number;
  contentLanguage: string; // ISO 639-1
  contributor: ContributorSummary;
  createdAt: string; // ISO 8601, UTC
}
