import type { Messages } from '@/i18n/dictionaries';

/** The strings the filter panel and the results toolbar show. */
export type FilterMessages = Pick<Messages, 'filters' | 'contentType' | 'resourceType' | 'level'> & {
  purposeValues: Messages['resource']['purposeValues'];
};

export function pickFilterMessages(dict: Messages): FilterMessages {
  const { filters, contentType, resourceType, level } = dict;
  return { filters, contentType, resourceType, level, purposeValues: dict.resource.purposeValues };
}
