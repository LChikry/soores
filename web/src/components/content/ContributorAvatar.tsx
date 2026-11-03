import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import type { Locale } from '@/i18n/config';
import type { ContributorSummary } from '@/lib/api/types';
import { getInitials } from '@/lib/format/initials';
import { hueStyle } from '@/lib/format/hue';

// Initials on a tinted circle. Decorative: the contributor's name is written
// right next to it. When avatars exist, add <AvatarImage> (next/image) here.

export function ContributorAvatar({
  contributor,
  locale,
}: {
  contributor: ContributorSummary;
  locale: Locale;
}) {
  return (
    // The tint sits on the root; the fallback is made transparent and
    // inherits its color, because its own bg-muted would otherwise win.
    <Avatar
      aria-hidden
      className="avatar-tint size-10 after:hidden"
      style={hueStyle(contributor.id)}
    >
      <AvatarFallback className="bg-transparent text-sm font-semibold text-current">
        {getInitials(contributor.displayName, locale)}
      </AvatarFallback>
    </Avatar>
  );
}
