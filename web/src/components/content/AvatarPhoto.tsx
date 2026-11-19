'use client';

// Client Component: an avatar image that removes itself when it fails to load, uncovering the initials below.

import { useState } from 'react';

export function AvatarPhoto({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    // A plain <img>: avatars are links to any site (no next/image proxying of arbitrary URLs). no-referrer: the
    // image host doesn't learn which page showed it.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="absolute inset-0 size-full rounded-full object-cover"
    />
  );
}
