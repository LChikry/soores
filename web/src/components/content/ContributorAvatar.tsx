import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import type { Locale } from '@/i18n/config';
import type { Contributor } from '@/lib/api/types';
import { getInitials } from '@/lib/format/initials';
import { hueStyle } from '@/lib/format/hue';

// Initials on a tinted circle. Decorative: the contributor's name is written
// right next to it. When avatars exist, add <AvatarImage> (next/image) here.

export function ContributorAvatar({
  contributor,
  locale,
  className = 'size-10 text-sm',
}: {
  contributor: Pick<Contributor, 'id' | 'displayName'> | undefined; // undefined once the account is deleted
  locale: Locale;
  className?: string; // size and text size
}) {
  const id = contributor?.id ?? 'deleted';
  return (
    // The tint sits on the root; the fallback is made transparent and
    // inherits its color, because its own bg-muted would otherwise win.
    <Avatar
      aria-hidden
      className={`avatar-tint after:hidden ${className}`}
      style={hueStyle(id)}
    >
      <AvatarFallback className="bg-transparent font-semibold text-current">
        {contributor ? getInitials(contributor.displayName ?? '', locale) : '?'}
      </AvatarFallback>
    </Avatar>
  );
}
