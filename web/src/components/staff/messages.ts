import { pickCommunityMessages, type CommunityMessages } from '@/components/community/messages';
import type { MetadataMessages } from '@/components/moderation/ResourceMetadataDialog';
import type { Messages } from '@/i18n/dictionaries';

/** The strings the moderation and admin pages show. */
export type StaffMessages = CommunityMessages &
  Pick<Messages, 'staff' | 'contentType'> & { metadata: MetadataMessages };

export function pickStaffMessages(dict: Messages): StaffMessages {
  return {
    ...pickCommunityMessages(dict),
    staff: dict.staff,
    contentType: dict.contentType,
    metadata: { level: dict.level, resourceType: dict.resourceType, newResource: dict.newResource, purposeValues: dict.resource.purposeValues },
  };
}
