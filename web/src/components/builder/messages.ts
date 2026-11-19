import type { Messages } from '@/i18n/dictionaries';

/** The strings both builders show. */
export type BuilderMessages = Pick<
  Messages,
  'builder' | 'annotation' | 'level' | 'resourceType' | 'contentType' | 'problems' | 'duration' | 'newResource'
> & { purposeValues: Messages['resource']['purposeValues'] };

export function pickBuilderMessages(dict: Messages): BuilderMessages {
  const { builder, annotation, level, resourceType, contentType, problems, duration, newResource } = dict;
  return { builder, annotation, level, resourceType, contentType, problems, duration, newResource, purposeValues: dict.resource.purposeValues };
}
